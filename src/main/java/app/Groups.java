package app;

import static app.Ledger.require;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@ConditionalOnProperty(name = "service", havingValue = "ledger")
@RequestMapping("/api/groups")
@Transactional
class Groups {

  final JdbcTemplate db;

  Groups(JdbcTemplate db) {
    this.db = db;
  }

  static String id() {
    return UUID.randomUUID().toString();
  }

  static String clean(String s, int max) {
    require(
      s != null && !s.isBlank() && s.strip().length() <= max,
      "Please enter a name or message within the length limit."
    );
    return s.strip();
  }

  static String hash(String code) {
    try {
      return HexFormat.of().formatHex(
        MessageDigest.getInstance("SHA-256").digest(
          code.getBytes(StandardCharsets.UTF_8)
        )
      );
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  record Input(
    String title,
    List<String> names,
    String code,
    String person,
    String body,
    String sender,
    String recipient,
    Long cents,
    Map<String, Long> shares,
    LocalDate date,
    String event
  ) {}

  record Person(String id, String nickname, boolean linked) {}

  record Entry(
    String id,
    String actor,
    String sender,
    String recipient,
    String kind,
    String body,
    long cents,
    LocalDate date,
    String status,
    long created,
    Map<String, Long> shares
  ) {}

  record Debt(String from, String to, long cents) {}

  record Access(String me, boolean owner) {}

  record Pair(String a, String b) {}

  record Detail(
    String me,
    boolean owner,
    List<Person> people,
    List<Entry> events,
    List<Debt> debts
  ) {}

  @GetMapping
  List<Map<String, Object>> list(
    @RequestHeader(value = "Authorization", defaultValue = "") String h
  ) {
    return db.queryForList(
      """
       SELECT g.id,g.title,g.currency,
         (SELECT COUNT(*) FROM group_event e WHERE e.group_id=g.id AND e.recipient=p.id
          AND ((e.kind='reminder' AND e.status='active') OR (e.kind='payment' AND e.status='pending'))) AS notices
       FROM sharing_group g JOIN group_person p ON g.id=p.group_id
       WHERE p.member_id=? ORDER BY g.created_at DESC
      """,
      Ledger.user(h)
    );
  }

  void person(String g, String name, String member) {
    db.update(
      "INSERT INTO group_person(id,group_id,nickname,member_id) VALUES(?,?,?,?)",
      id(),
      g,
      clean(name, 60),
      member
    );
  }

  @PostMapping
  Map<String, String> create(
    @RequestHeader("Authorization") String h,
    @RequestBody Input data
  ) {
    String member = Ledger.user(h),
      g = id();
    String currency = db.queryForObject(
      "SELECT COALESCE((SELECT currency FROM member_region WHERE member_id=?),'INR')",
      String.class,
      member
    );
    db.update(
      "INSERT INTO sharing_group(id,title,owner_id,currency) VALUES(?,?,?,?)",
      g,
      clean(data.title, 80),
      member,
      currency
    );
    person(
      g,
      db.queryForObject(
        "SELECT name FROM member WHERE id=?",
        String.class,
        member
      ),
      member
    );
    if (data.names != null) {
      require(data.names.size() <= 29, "A group can have up to 30 people.");
      for (String name : data.names) person(g, name, null);
    }
    return Map.of("id", g);
  }

  @PostMapping("/join")
  Map<String, String> join(
    @RequestHeader("Authorization") String h,
    @RequestBody Input data
  ) {
    String member = Ledger.user(h),
      digest = hash(clean(data.code, 100));
    var groups = db.queryForList(
      "SELECT group_id FROM group_person WHERE invite_hash=? AND expires_at>UTC_TIMESTAMP()",
      String.class,
      digest
    );
    require(
      groups.size() == 1,
      "This invitation is invalid, expired or already used."
    );
    int n = db.update(
      "UPDATE group_person SET member_id=?,invite_hash=NULL,expires_at=NULL WHERE invite_hash=? AND member_id IS NULL AND expires_at>UTC_TIMESTAMP()",
      member,
      digest
    );
    require(n == 1, "This invitation is no longer valid.");
    return Map.of("id", groups.get(0));
  }

  Access access(String g, String h, boolean write) {
    String member = Ledger.user(h);
    if (write) db.queryForList(
      "SELECT id FROM sharing_group WHERE id=? FOR UPDATE",
      g
    );
    var members = db.query(
      "SELECT p.id,g.owner_id FROM group_person p JOIN sharing_group g ON g.id=p.group_id WHERE g.id=? AND p.member_id=?",
      (rs, i) -> new Access(rs.getString(1), member.equals(rs.getString(2))),
      g,
      member
    );
    require(members.size() == 1, "Group unavailable.");
    return members.get(0);
  }

  // Track debts between the actual payer and each participant in integer minor units.
  static List<Debt> balances(List<Entry> entries) {
    Map<Pair, Long> net = new LinkedHashMap<>();
    for (Entry e : entries) {
      if (!"active".equals(e.status)) continue;
      if (e.kind.equals("expense")) e.shares.forEach((person, cents) ->
        add(net, person, e.sender, cents)
      );
      if (e.kind.equals("payment")) add(net, e.recipient, e.sender, e.cents);
    }
    List<Debt> debts = new ArrayList<>();
    net.forEach((p, n) -> {
      if (n > 0) debts.add(new Debt(p.a, p.b, n));
      if (n < 0) debts.add(new Debt(p.b, p.a, -n));
    });
    return debts;
  }

  static void add(
    Map<Pair, Long> net,
    String debtor,
    String creditor,
    long amount
  ) {
    int order = debtor.compareTo(creditor);
    if (order != 0) net.merge(
      order < 0 ? new Pair(debtor, creditor) : new Pair(creditor, debtor),
      order < 0 ? amount : -amount,
      Math::addExact
    );
  }

  Detail detail(String g, Access a) {
    var people = db.query(
      "SELECT id,nickname,member_id FROM group_person WHERE group_id=? ORDER BY joined_order",
      (r, i) ->
        new Person(r.getString(1), r.getString(2), r.getString(3) != null),
      g
    );
    Map<String, Map<String, Long>> shares = new HashMap<>();
    db.query(
      "SELECT s.event_id,s.person_id,s.cents FROM group_share s JOIN group_event e ON e.id=s.event_id WHERE e.group_id=?",
      r -> {
        shares
          .computeIfAbsent(r.getString(1), k -> new LinkedHashMap<>())
          .put(r.getString(2), r.getLong(3));
      },
      g
    );
    var entries = db.query(
      "SELECT *,UNIX_TIMESTAMP(created_at)*1000 AS ms FROM group_event WHERE group_id=? ORDER BY sequence_no DESC",
      (r, i) ->
        new Entry(
          r.getString("id"),
          r.getString("actor"),
          r.getString("sender"),
          r.getString("recipient"),
          r.getString("kind"),
          r.getString("body"),
          r.getLong("cents"),
          r.getObject("spent_on", LocalDate.class),
          r.getString("status"),
          r.getLong("ms"),
          shares.getOrDefault(r.getString("id"), Map.of())
        ),
      g
    );
    return new Detail(a.me, a.owner, people, entries, balances(entries));
  }

  @GetMapping("/{g}")
  Detail load(
    @RequestHeader("Authorization") String h,
    @PathVariable String g
  ) {
    return detail(g, access(g, h, false));
  }

  @PostMapping("/{g}/{action}")
  Map<String, String> change(
    @RequestHeader("Authorization") String h,
    @PathVariable String g,
    @PathVariable String action,
    @RequestBody Input d
  ) {
    Access a = access(g, h, true);
    Detail state = detail(g, a);
    Set<String> ids = new HashSet<>(),
      guests = new HashSet<>();
    for (Person p : state.people) {
      ids.add(p.id);
      if (!p.linked) guests.add(p.id);
    }
    String event = id();
    switch (action) {
      case "person" -> {
        require(
          a.owner && ids.size() < 30,
          "Only the organizer can add people, up to 30."
        );
        person(g, d.title, null);
      }
      case "invite", "revoke" -> {
        require(
          a.owner && guests.contains(d.person),
          "Only the organizer can invite an unlinked guest."
        );
        String code = id();
        int n = db.update(
          "UPDATE group_person SET invite_hash=?,expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 7 DAY) WHERE id=? AND group_id=? AND member_id IS NULL",
          action.equals("invite") ? hash(code) : null,
          d.person,
          g
        );
        require(n == 1, "Guest unavailable.");
        if (action.equals("invite")) return Map.of("code", code);
      }
      case "expense" -> {
        require(
          ids.contains(d.sender) &&
            d.date != null &&
            d.date.getYear() > 1900 &&
            d.date.getYear() < 9999,
          "Choose a payer and date."
        );
        require(
          d.shares != null &&
            !d.shares.isEmpty() &&
            ids.containsAll(d.shares.keySet()),
          "Choose group participants."
        );
        require(
          d.cents != null && d.cents > 0 && d.cents <= 100000000000L,
          "Check the bill total."
        );
        long total = 0;
        for (Long c : d.shares.values()) {
          require(c != null && c >= 0 && c <= d.cents, "Check shares.");
          total += c;
        }
        require(total == d.cents, "Shares must add up to the total.");
        insert(
          event,
          g,
          a.me,
          d.sender,
          null,
          action,
          clean(d.body, 90),
          total,
          d.date,
          "active"
        );
        d.shares.forEach((person, c) ->
          db.update(
            "INSERT INTO group_share(event_id,person_id,cents) VALUES(?,?,?)",
            event,
            person,
            c
          )
        );
      }
      case "chat" -> insert(
        event,
        g,
        a.me,
        a.me,
        null,
        action,
        clean(d.body, 1000),
        0,
        null,
        "active"
      );
      case "payment", "reminder" -> {
        Debt due = state.debts
          .stream()
          .filter(b -> b.from.equals(d.sender) && b.to.equals(d.recipient))
          .findFirst()
          .orElseThrow(() ->
            new IllegalArgumentException("Balance changed. Refresh first.")
          );
        boolean creditor =
          a.me.equals(d.recipient) || (a.owner && guests.contains(d.recipient));
        boolean debtor =
          a.me.equals(d.sender) || (a.owner && guests.contains(d.sender));
        if (action.equals("reminder")) {
          require(
            creditor,
            "Only the person owed or a guest’s organizer can remind."
          );
          db.update(
            "UPDATE group_event SET status='closed' WHERE group_id=? AND kind='reminder' AND sender=? AND recipient=?",
            g,
            d.recipient,
            d.sender
          );
          insert(
            event,
            g,
            a.me,
            d.recipient,
            d.sender,
            action,
            "Payment reminder",
            due.cents,
            null,
            "active"
          );
        } else {
          require(
            creditor || debtor,
            "Only people involved may record a repayment."
          );
          require(
            d.cents != null && d.cents > 0 && d.cents <= due.cents,
            "Choose an amount within the current balance."
          );
          require(
            state.events
              .stream()
              .noneMatch(
                e ->
                  e.status.equals("pending") &&
                  e.sender.equals(d.sender) &&
                  e.recipient.equals(d.recipient)
              ),
            "A payment is waiting for confirmation."
          );
          insert(
            event,
            g,
            a.me,
            d.sender,
            d.recipient,
            action,
            "Repayment",
            d.cents,
            null,
            creditor ? "active" : "pending"
          );
        }
      }
      case "void", "confirm", "reject", "dismiss" -> {
        Entry e = state.events
          .stream()
          .filter(x -> x.id.equals(d.event))
          .findFirst()
          .orElseThrow(() ->
            new IllegalArgumentException("Entry unavailable.")
          );
        String status = "closed";
        if (action.equals("void")) {
          require(
            e.kind.equals("expense") &&
              e.status.equals("active") &&
              (a.owner || a.me.equals(e.actor)),
            "Only the organizer or author may void this bill."
          );
          status = "void";
        } else if (action.equals("dismiss")) {
          require(
            e.kind.equals("reminder") && a.me.equals(e.recipient),
            "Reminder unavailable."
          );
        } else {
          require(
            e.kind.equals("payment") &&
              e.status.equals("pending") &&
              (a.me.equals(e.recipient) ||
                (a.owner && guests.contains(e.recipient)) ||
                (action.equals("reject") && a.me.equals(e.sender))),
            "Payment unavailable."
          );
          if (action.equals("confirm")) {
            require(
              state.debts
                .stream()
                .anyMatch(
                  b ->
                    b.from.equals(e.sender) &&
                    b.to.equals(e.recipient) &&
                    b.cents >= e.cents
                ),
              "Balance changed. Decline this entry and enter the correct amount."
            );
            status = "active";
          } else status = "declined";
        }
        db.update(
          "UPDATE group_event SET status=? WHERE id=? AND group_id=?",
          status,
          e.id,
          g
        );
      }
      default -> throw new IllegalArgumentException("Unknown group action.");
    }
    if (Set.of("payment", "confirm", "expense", "void").contains(action)) {
      Detail fresh = detail(g, a);
      for (Entry e : fresh.events)
        if (
          e.kind.equals("reminder") &&
          e.status.equals("active") &&
          fresh.debts
            .stream()
            .noneMatch(
              b ->
                b.from.equals(e.recipient) &&
                b.to.equals(e.sender) &&
                b.cents == e.cents
            )
        ) db.update("UPDATE group_event SET status='closed' WHERE id=?", e.id);
    }
    return Map.of("id", g);
  }

  void insert(
    String id,
    String g,
    String actor,
    String sender,
    String recipient,
    String kind,
    String body,
    long cents,
    LocalDate date,
    String status
  ) {
    db.update(
      "INSERT INTO group_event(id,group_id,actor,sender,recipient,kind,body,cents,spent_on,status) VALUES(?,?,?,?,?,?,?,?,?,?)",
      id,
      g,
      actor,
      sender,
      recipient,
      kind,
      body,
      cents,
      date,
      status
    );
  }
}
