FROM eclipse-temurin:21-jre AS api
COPY backend/target/ledger-1.jar /app.jar
USER 10001
ENTRYPOINT ["java","-Xmx192m","-jar","/app.jar"]

FROM nginx:1.28-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY frontend/dist/ /usr/share/nginx/html/
