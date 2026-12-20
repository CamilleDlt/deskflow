"use client";
// Dernier recours : erreur hors d'un écran (layout, vérification de la session).
// Remplace toute la page, sans les styles de l'application : d'où les styles
// écrits ici.
import { useEffect } from "react";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#f5f6fa", color: "#0f172a", fontFamily: "system-ui, sans-serif" }}>
        <title>Erreur · DeskFlow</title>
        <main role="alert" style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>DeskFlow est momentanément indisponible</h1>
          <p style={{ color: "#475569", margin: "12px 0 24px" }}>Réessayez dans un instant.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ border: 0, borderRadius: 12, padding: "10px 18px", background: "#4f46e5", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}
          >
            Réessayer
          </button>
        </main>
      </body>
    </html>
  );
}
