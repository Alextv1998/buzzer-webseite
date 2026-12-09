# SHOWLEX 1.0 – Grundsystem (Testversion)

1. Bestehendes GitHub-Repository sichern. ZIP entpacken und alle enthaltenen Dateien ins Repository übernehmen. Render Build Command: npm install; Start Command: npm start. Node 22 empfohlen.
2. Kostenloses Supabase-Projekt erstellen. Im SQL Editor setup.sql ausführen. Render Environment: SUPABASE_URL (Projekt-URL), SUPABASE_SERVICE_ROLE_KEY (geheimer service_role-Schlüssel). Niemals in GitHub eintragen. Ohne diese Variablen ist der lokale Speicher auf Render nicht dauerhaft.
3. Optional für Updates: GitHub Fine-grained Personal Access Token nur für dieses Repository mit Contents: Read and write erstellen. In Render GITHUB_UPDATE_TOKEN, GITHUB_REPO (Eigentümer/Repository), GITHUB_BRANCH (z.B. main) setzen. Auto Deploy in Render aktivieren. Nur vertrauenswürdige ZIPs installieren. ZIP muss Dateien direkt im Wurzelverzeichnis enthalten. Maximal 5 MB.
4. Host wie bisher anmelden. Profile auswählen, erstellen, kopieren, bearbeiten. Profilwechsel nur ohne verbundene Spieler; erneute Anmeldung erforderlich. Layout-Speicherstatus kontrollieren. Backup lädt JSON herunter. Update erstellt einen GitHub-Commit; Deployment in Render kontrollieren.
5. Vor einem Update Backup herunterladen. Wiederherstellung und automatische Backups sind noch nicht implementiert. Code-Rollback derzeit über GitHub/Render. Live-Spielzustand bleibt flüchtig. Keine parallelen Shows.

Testversion: Syntax geprüft, kein Live-Test gegen Supabase/GitHub/Render. Vor produktivem Einsatz separat testen. Bestehende lokale Musiklex-Layouts werden übernommen, wenn noch kein Serverlayout existiert. Das bisherige Host-Passwort bleibt erhalten; HOST_PASSWORD_HASH kann serverseitig geändert werden.
