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

@SpringBootApplication
@RestController
@RestControllerAdvice
public class Application {

  public static void main(String[] args) {
    SpringApplication.run(Application.class, args);
  }

  @GetMapping("/health")
  public String health() {
    return "ok";
  }

  static final SecretKey key = Keys.hmacShaKeyFor(
    System.getenv("JWT_SECRET").getBytes(StandardCharsets.UTF_8)
  );

  static Claims read(String header) {
    if (
      !header.startsWith("Bearer ") || header.length() < 10
    ) throw new JwtException("Missing");
    return Jwts.parser()
      .verifyWith(key)
      .build()
      .parseSignedClaims(header.substring(7))
      .getPayload();
  }

  @ExceptionHandler({
    IllegalArgumentException.class,
    DataIntegrityViolationException.class,
    OptimisticLockingFailureException.class,
  })
  ResponseEntity<String> invalid(Exception e) {
    return ResponseEntity.badRequest().body(
      e instanceof IllegalArgumentException
        ? e.getMessage()
        : "Record already exists or changed. Refresh and try again."
    );
  }

  @ExceptionHandler(JwtException.class)
  ResponseEntity<String> expired() {
    return ResponseEntity.status(401).body("Please sign in again.");
  }
}
