package app;

import com.fasterxml.jackson.annotation.JsonIgnore;
import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import javax.crypto.SecretKey;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Entity
@Table(
  indexes = @Index(columnList = "owner_id"),
  uniqueConstraints = @UniqueConstraint(
    columnNames = { "owner_id", "budget_key" }
  )
)
class Item {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  public String id;

  @JsonIgnore
  @Column(name = "owner_id")
  public String ownerId;

  @JsonIgnore
  @Column(name = "budget_key")
  public String budgetKey;

  @Version
  public Long version;

  public String kind, label, category, account, cadence;
  public LocalDate date;

  @Column(precision = 15, scale = 2)
  public BigDecimal amount;

  @Column(precision = 15, scale = 2)
  public BigDecimal saved;

  public Integer anchor;
}

interface Items extends JpaRepository<Item, String> {
  List<Item> findByOwnerId(String owner);
  Optional<Item> findByOwnerIdAndId(String owner, String id);
  boolean existsByOwnerIdAndAccount(String owner, String id);
}

@RestController
@ConditionalOnProperty(name = "service", havingValue = "ledger")
@RequestMapping("/api/items")
@Transactional
class Ledger {

  final Items db;

  @PersistenceContext
  EntityManager em;

  Ledger(Items db) {
    this.db = db;
  }

  static String user(String h) {
    return Application.read(h).getSubject();
  }

  static void require(boolean ok, String message) {
    if (!ok) throw new IllegalArgumentException(message);
  }

  Item get(String owner, String id) {
    return db
      .findByOwnerIdAndId(owner, id)
      .orElseThrow(() -> new IllegalArgumentException("Record unavailable."));
  }

  @GetMapping
  List<Item> list(
    @RequestHeader(value = "Authorization", defaultValue = "") String h
  ) {
    return db.findByOwnerId(user(h));
  }

  @PostMapping
  Item create(
    @RequestHeader(value = "Authorization", defaultValue = "") String h,
    @RequestBody Item row
  ) {
    row.id = null;
    row.version = null;
    return save(user(h), row, null);
  }

  @PutMapping("/{id}")
  Item update(
    @RequestHeader(value = "Authorization", defaultValue = "") String h,
    @PathVariable String id,
    @RequestBody Item row
  ) {
    String owner = user(h);
    Item old = get(owner, id);
    require(
      Objects.equals(row.version, old.version) && old.kind.equals(row.kind),
      "Record changed. Refresh first."
    );
    row.id = id;
    return save(owner, row, old);
  }

  Item save(String owner, Item r, Item old) {
    r.ownerId = owner;
    require(
      r.kind != null &&
        Set.of(
          "Account",
          "Income",
          "Expense",
          "Budget",
          "Reminder",
          "Goal"
        ).contains(r.kind),
      "Invalid type."
    );
    boolean account = r.kind.equals("Account");
    require(
      r.amount != null &&
        r.amount.scale() <= 2 &&
        r.amount.abs().compareTo(new BigDecimal("1000000000000")) < 0 &&
        (account || r.amount.signum() > 0),
      "Check the amount and use up to two decimal places."
    );
    require(
      r.label != null && !r.label.isBlank() && r.label.length() <= 90,
      "Enter a short name."
    );
    r.label = r.label.strip();
    if (!account && !r.kind.equals("Goal")) require(
      r.date != null && r.date.getYear() > 1900 && r.date.getYear() < 9999,
      "Check date."
    );
    if (Set.of("Income", "Expense", "Reminder").contains(r.kind)) {
      require(r.account != null, "Choose an account.");
      Item a = get(owner, r.account);
      require(a.kind.equals("Account"), "Choose an account.");
      em.lock(a, LockModeType.PESSIMISTIC_WRITE);
    } else r.account = null;
    if (!account && !r.kind.equals("Goal")) {
      Set<String> categories = r.kind.equals("Income")
        ? Set.of("Salary", "Freelance", "Investments", "Other")
        : Set.of(
            "Food & Dining",
            "Transport",
            "Shopping",
            "Bills",
            "Entertainment",
            "Health",
            "Housing",
            "Travel",
            "Other"
          );
      require(
        r.category != null && categories.contains(r.category),
        "Select a category."
      );
    }
    if (r.kind.equals("Budget")) r.budgetKey =
      YearMonth.from(r.date) + "-" + r.category;
    if (r.kind.equals("Goal")) require(
      r.saved != null &&
        r.saved.signum() >= 0 &&
        r.saved.scale() <= 2 &&
        r.saved.compareTo(r.amount) <= 0,
      "Check saved amount."
    );
    if (r.kind.equals("Reminder")) {
      require(
        r.cadence != null &&
          Set.of("Weekly", "Monthly", "Yearly").contains(r.cadence),
        "Choose frequency."
      );
      r.anchor =
        old != null && old.date.equals(r.date)
          ? old.anchor
          : r.date.getDayOfMonth();
    }
    return db.saveAndFlush(r);
  }

  @DeleteMapping("/{id}")
  void delete(
    @RequestHeader(value = "Authorization", defaultValue = "") String h,
    @PathVariable String id
  ) {
    String owner = user(h);
    Item r = get(owner, id);
    em.lock(r, LockModeType.PESSIMISTIC_WRITE);
    require(
      !db.existsByOwnerIdAndAccount(owner, id),
      "Move or remove linked transactions and reminders first."
    );
    db.delete(r);
  }

  @PostMapping("/{id}/pay")
  Item pay(
    @RequestHeader(value = "Authorization", defaultValue = "") String h,
    @PathVariable String id,
    @RequestParam long version
  ) {
    String owner = user(h);
    Item r = get(owner, id);
    require(
      r.kind.equals("Reminder") && r.version == version,
      "Reminder changed. Refresh first."
    );
    Item payment = new Item();
    payment.kind = "Expense";
    payment.label = r.label;
    payment.category = r.category;
    payment.account = r.account;
    payment.amount = r.amount;
    payment.date = LocalDate.now(ZoneId.of(Application.read(h).get("zone",String.class)));
    LocalDate next = switch (r.cadence) {
      case "Weekly" -> r.date.plusWeeks(1);
      case "Monthly" -> r.date.plusMonths(1);
      default -> r.date.plusYears(1);
    };
    r.date = r.cadence.equals("Weekly")
      ? next
      : next.withDayOfMonth(Math.min(next.lengthOfMonth(), r.anchor));
    return save(owner, payment, null);
  }
}
