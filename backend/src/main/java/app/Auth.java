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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@Entity
class Member {

  @Id
  @GeneratedValue(strategy = GenerationType.UUID)
  public String id;

  @Column(unique = true, nullable = false)
  public String email;

  public String name, hash;
  public boolean admin;
}

interface Members extends JpaRepository<Member, String> {
  Optional<Member> findByEmail(String email);
}

@RestController
@ConditionalOnProperty(name = "service", havingValue = "auth")
@RequestMapping("/api/auth")
class Auth {

  final Members users;
  final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(11);

  final JdbcTemplate jdbc;

  Auth(Members users, JdbcTemplate jdbc) {
    this.users = users;
    this.jdbc = jdbc;
  }

  record Credentials(
    String email,
    String password,
    String name,
    String currency,
    String zone
  ) {}

  record Region(String currency, String zone) {}

  @Transactional
  @PostMapping("/{action:register|login}")
  Map<String, Object> enter(
    @PathVariable String action,
    @RequestBody Credentials c
  ) {
    String email = Objects.toString(c.email, "")
      .strip()
      .toLowerCase(Locale.ROOT);
    if (
      email.length() > 200 ||
      !email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") ||
      c.password == null ||
      c.password.length() < 8 ||
      c.password.getBytes(StandardCharsets.UTF_8).length > 72
    ) throw new IllegalArgumentException(
      "Enter a valid email and a password of 8–72 bytes."
    );
    Member m;
    Region region;
    if (action.equals("register")) {
      region = new Region(
        Objects.requireNonNullElse(c.currency, "INR"),
        Objects.requireNonNullElse(c.zone, "Asia/Kolkata")
      );
      if (
        !ZoneId.getAvailableZoneIds().contains(region.zone) ||
        !Set.of(
          "INR",
          "USD",
          "EUR",
          "GBP",
          "JPY",
          "AUD",
          "CAD",
          "NZD",
          "CHF",
          "CNY",
          "SGD",
          "HKD",
          "MYR",
          "PHP",
          "IDR",
          "BRL",
          "MXN",
          "ZAR",
          "AED",
          "SAR",
          "NPR",
          "PKR",
          "BDT",
          "LKR",
          "THB",
          "KRW",
          "TRY",
          "NGN",
          "KES",
          "SEK",
          "NOK",
          "PLN"
        ).contains(region.currency)
      ) throw new IllegalArgumentException(
        "Choose a supported currency and time zone."
      );
      m = new Member();
      m.name = Objects.toString(c.name, "").strip();
      if (
        m.name.isBlank() || m.name.length() > 60
      ) throw new IllegalArgumentException("Enter a name up to 60 characters.");
      m.email = email;
      m.hash = bcrypt.encode(c.password);
      users.saveAndFlush(m);
      jdbc.update(
        "insert into member_region(member_id,currency,zone) values(?,?,?)",
        m.id,
        region.currency,
        region.zone
      );
    } else {
      m = users.findByEmail(email).orElse(null);
      if (
        m == null || !bcrypt.matches(c.password, m.hash)
      ) throw new IllegalArgumentException("Incorrect email or password.");
      region = jdbc
        .query(
          "select currency,zone from member_region where member_id=?",
          (rs, i) -> new Region(rs.getString(1), rs.getString(2)),
          m.id
        )
        .stream()
        .findFirst()
        .orElse(new Region("INR", "Asia/Kolkata"));
    }
    return session(m, region);
  }

  Map<String, Object> session(Member m, Region region) {
    String token = Jwts.builder()
      .subject(m.id)
      .claim("admin", m.admin)
      .claim("zone", region.zone)
      .expiration(new Date(System.currentTimeMillis() + 28800000))
      .signWith(Application.key)
      .compact();
    return Map.of(
      "id",
      m.id,
      "token",
      token,
      "name",
      m.name,
      "currency",
      region.currency,
      "zone",
      region.zone,
      "admin",
      m.admin,
      "email",
      m.email
    );
  }

  @GetMapping("/stats")
  ResponseEntity<?> stats(
    @RequestHeader(value = "Authorization", defaultValue = "") String header
  ) {
    if (
      !Boolean.TRUE.equals(Application.read(header).get("admin"))
    ) return ResponseEntity.status(403).build();
    return ResponseEntity.ok(Map.of("members", users.count()));
  }
}
