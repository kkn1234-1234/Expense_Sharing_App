# Deployment

## Containers

Use Docker Compose v2 with a running Linux engine. Create an ignored deploy/.env containing independent random values for JWT_SECRET (64 hex characters) and DB_PASSWORD (48 hex characters). From the repository root run the following.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
mvn -f backend/pom.xml package
docker compose -f deploy/compose.yaml up -d --build
docker compose -f deploy/compose.yaml ps
docker compose -f deploy/compose.yaml logs auth ledger
```

Open http://127.0.0.1:8080 once both services have started. The web container serves the built React bundle. Nginx routes authentication and ledger requests to internal pools with Docker DNS resolution. Only the gateway binds to the host. This optional Docker stack uses its own expense_sharing database on the mysql volume. For the existing Windows MySQL server use Run-TabMates.cmd instead. Stop with `docker compose -f deploy/compose.yaml down` and preserve the volume.

After initial schema creation, increase replicas with `docker compose -f deploy/compose.yaml up -d --scale ledger=2 --scale auth=2`. API replicas must share the signing secret and database. This command scales manually.

## Cloud rollout plan

Build the deploy/Dockerfile targets api and web and push versioned images to a private registry. Run two separate API services on ECS or EC2 with SERVICE set to auth and ledger respectively. Configure BIND_ADDRESS, DB_URL, DB_USER, DB_PASSWORD and JWT_SECRET from the deployment environment and secrets manager. Use an encrypted private MySQL database with backups and certificate verification. Replace startup table creation with reviewed migrations before multi-instance production deployment.

Use an HTTPS load balancer with path routing to separate target groups. Check /health on port 8080. Set service autoscaling policies on request count and CPU with limits based on database capacity. For static hosting upload frontend/dist to a private S3 bucket served through CloudFront with origin access control. Route /api/* to the load balancer, forward Authorization and all required methods and disable caching for API paths. Keep the database off the public internet. Configure rate limits, logging, token rotation and recovery tests before handling real financial records.

The GitHub workflow builds the UI and JAR, runs browser tests, exercises Compose and archives the build. It requires a remote repository and enabled Actions. No cloud credentials or public deployment are included.


## Google sign-in

The Google option stays hidden without configuration. Create a Web OAuth client with the exact application root including the trailing slash as its authorized redirect URI. For the Windows launcher use http://127.0.0.1:5180/ and for Compose use http://127.0.0.1:8080/ unless WEB_PORT is overridden. Use HTTPS for the public site. Supply GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI in the launch environment or the ignored deploy/.env. Never put the client secret in a frontend variable.

Login uses a state check, PKCE and a server-side authorization code exchange. The backend reads the verified provider profile and stores the provider subject. New Google accounts start in INR with India time. Existing password accounts cannot be claimed through a matching email. Use email registration to pick another region. Google sign-in needs a real OAuth client for end-to-end verification.

## Local verification

Compose uses prebuilt frontend/dist and backend/target/ledger-1.jar. Rebuild both before packaging. To test against an isolated stack set BASE_URL to the local gateway and run npm --prefix frontend test. Tests add fictional users and bills, so never run them against real data. From frontend run node scripts/walkthrough.mjs with a demo stack on port 18080 and Playwright FFmpeg installed to record the captioned demo.

## Optional release job

For an approved deployment, configure a protected production environment with required reviewers, JWT_SECRET and DB_PASSWORD. Use a trusted Linux Docker runner labeled tabmates-deploy, restricted to approved deployment workflows. Configure HTTPS reverse proxying to localhost port 8080. Optional Google credentials use secrets GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET plus the environment variable GOOGLE_REDIRECT_URI. Dispatch Verify TabMates on main with deploy checked. The release job consumes the same artifacts as verification, targets the tabmatesproduction Compose project and checks both API routes. Pushes and pull requests never invoke deployment. No public host is provisioned automatically.
