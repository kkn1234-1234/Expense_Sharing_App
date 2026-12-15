package app;

import static app.Ledger.require;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

@RestController
@RequestMapping("/api/auth/google")
@ConditionalOnProperty(name = "service", havingValue = "auth")
class GoogleLogin {

  final Auth auth;
  final String client = System.getenv().getOrDefault("GOOGLE_CLIENT_ID", "");
  final String secret = System.getenv().getOrDefault(
    "GOOGLE_CLIENT_SECRET",
    ""
  );
  final String redirect = System.getenv().getOrDefault(
    "GOOGLE_REDIRECT_URI",
    "http://127.0.0.1:5180/"
  );

  GoogleLogin(Auth auth) {
    this.auth = auth;
  }

  @GetMapping
  Map<String, String> config() {
    if (client.isBlank() || secret.isBlank()) return Map.of();
    return Map.of("client", client, "redirect", redirect);
  }

  record Code(String code, String verifier) {}

  @PostMapping
  @Transactional
  Map<String, Object> login(@RequestBody Code input) {
    require(
      !config().isEmpty() &&
        input.code != null &&
        input.verifier != null &&
        input.verifier.matches("[a-z0-9]{64}"),
      "Google sign-in unavailable."
    );
    var form = new LinkedMultiValueMap<String, String>();
    form.add("client_id", client);
    form.add("client_secret", secret);
    form.add("redirect_uri", redirect);
    form.add("grant_type", "authorization_code");
    form.add("code", input.code);
    form.add("code_verifier", input.verifier);
    JsonNode info;
    try {
      var http = RestClient.create();
      var tokens = http
        .post()
        .uri("https://oauth2.googleapis.com/token")
        .body(form)
        .retrieve()
        .body(JsonNode.class);
      String bearer = tokens.get("access_token").asText();
      info = http
        .get()
        .uri("https://openidconnect.googleapis.com/v1/userinfo")
        .headers(h -> h.setBearerAuth(bearer))
        .retrieve()
        .body(JsonNode.class);
    } catch (Exception e) {
      throw new IllegalArgumentException(
        "Google sign-in could not be verified. Try again."
      );
    }
    require(
      info != null &&
        info.path("email_verified").asBoolean(false) &&
        info.hasNonNull("sub") &&
        info.hasNonNull("email"),
      "A verified Google account is required."
    );
    String sub = info.get("sub").asText();
    var ids = auth.jdbc.queryForList(
      "select member_id from google_identity where subject_id=?",
      String.class,
      sub
    );
    if (!ids.isEmpty()) {
      Member m = auth.users.findById(ids.get(0)).orElseThrow();
      Auth.Region region = auth.jdbc.queryForObject(
        "select currency,zone from member_region where member_id=?",
        (r, i) -> new Auth.Region(r.getString(1), r.getString(2)),
        m.id
      );
      return auth.session(m, region);
    }
    String email = info.get("email").asText().toLowerCase(Locale.ROOT);
    require(
      auth.users.findByEmail(email).isEmpty(),
      "An account with this email already exists. Use your existing password."
    );
    String name = info.path("name").asText("Member");
    var session = auth.enter(
      "register",
      new Auth.Credentials(
        email,
        UUID.randomUUID().toString(),
        name.substring(0, Math.min(60, name.length())),
        null,
        null
      )
    );
    auth.jdbc.update(
      "insert into google_identity(subject_id,member_id) values(?,?)",
      sub,
      session.get("id")
    );
    return session;
  }
}
