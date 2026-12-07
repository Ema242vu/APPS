"use client";

import { use, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { getPublicProfile, type PublicProfile } from "@/lib/ranking";
import {
  averageInterval,
  formatInterval,
  formatPointTime,
  timeAgo,
} from "@/lib/time-format";
import {
  MISSION_DAYS,
  missionRewardIcon,
  missionRewardLabel,
} from "@/lib/missions";

const C = {
  gold: "#facc15",
  muted: "#9ca3af",
  dim: "#6b7280",
  border: "rgba(255,255,255,0.08)",
  card: "rgba(255,255,255,0.03)",
};

const cardStyle: CSSProperties = {
  padding: 18,
  borderRadius: 18,
  background: C.card,
  border: `1px solid ${C.border}`,
};

const listStyle: CSSProperties = {
  borderRadius: 14,
  border: `1px solid ${C.border}`,
  overflow: "hidden",
};

const rowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 11,
  padding: "10px 13px",
};

const rowTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: 13.5,
  fontWeight: 700,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

const rowSubStyle: CSSProperties = {
  margin: "2px 0 0",
  fontSize: 11,
  color: C.muted,
};

const rowAgoStyle: CSSProperties = {
  fontSize: 11,
  color: C.dim,
  whiteSpace: "nowrap",
};

function Stat({ icon, label, value }: { icon: string; label: string; value: number }) {
  return (
    <div
      style={{
        padding: "11px 8px",
        borderRadius: 14,
        background: C.card,
        border: `1px solid ${C.border}`,
        textAlign: "center",
      }}
    >
      <p style={{ margin: 0, fontSize: 17, lineHeight: 1 }}>{icon}</p>
      <p style={{ margin: "5px 0 0", fontSize: 20, fontWeight: 800, color: C.gold }}>
        {value}
      </p>
      <p style={{ margin: "1px 0 0", fontSize: 11, color: C.muted }}>{label}</p>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return (
    <p
      style={{
        margin: 0,
        padding: "14px",
        borderRadius: 14,
        border: `1px dashed ${C.border}`,
        color: C.muted,
        fontSize: 13,
        textAlign: "center",
      }}
    >
      {children}
    </p>
  );
}

function EventRow({
  icon,
  title,
  detail,
  createdAt,
  last,
}: {
  icon: string;
  title: string;
  detail: string;
  createdAt: number;
  last: boolean;
}) {
  return (
    <div
      style={{
        ...rowStyle,
        borderBottom: last ? "none" : `1px solid rgba(255,255,255,0.04)`,
      }}
    >
      <span style={{ fontSize: 17 }} aria-hidden>
        {icon}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={rowTitleStyle}>{title}</p>
        <p style={rowSubStyle}>{detail}</p>
      </div>
      <span style={rowAgoStyle}>{timeAgo(createdAt)}</span>
    </div>
  );
}

type ProfileStatus = "loading" | "ready" | "notfound" | "error";

type LoadedProfile = {
  forUser: string;
  status: ProfileStatus;
  profile: PublicProfile | null;
};

/* Next entrega el segmento de la ruta tal como viene en la URL
   (por ejemplo "Gg%20bros%20ser%C3%A9%20el%20goat"). Si no se
   decodifica aquí, `getPublicProfile` lo vuelve a codificar y la API
   busca un nombre que no existe. Se decodifica una sola vez. */
function decodeUsername(value: string | undefined): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw;
  }
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username: raw } = use(params);
  const username = decodeUsername(raw);

  const [loaded, setLoaded] = useState<LoadedProfile>({
    forUser: "",
    status: "loading",
    profile: null,
  });

  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    (async () => {
      const result = await getPublicProfile(username);
      if (cancelled) return;
      if (result.status === 404) {
        setLoaded({ forUser: username, status: "notfound", profile: null });
        return;
      }
      if (!result.profile) {
        setLoaded({ forUser: username, status: "error", profile: null });
        return;
      }
      setLoaded({ forUser: username, status: "ready", profile: result.profile });
    })();

    return () => {
      cancelled = true;
    };
  }, [username]);

  const status: ProfileStatus = !username
    ? "notfound"
    : loaded.forUser === username
      ? loaded.status
      : "loading";
  const profile = loaded.forUser === username ? loaded.profile : null;

  const backLink = (
    <Link
      href="/ranking"
      className="bounce-click"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        marginBottom: 18,
        padding: "8px 14px",
        borderRadius: 10,
        border: `1px solid rgba(255,255,255,0.12)`,
        color: C.gold,
        textDecoration: "none",
        fontWeight: 600,
        fontSize: 14,
      }}
    >
      ← Volver al ranking
    </Link>
  );

  if (status === "loading") {
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 120px" }}>
        {backLink}
        <div style={{ ...cardStyle, textAlign: "center" }}>
          <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>Cargando perfil...</p>
        </div>
      </div>
    );
  }

  if (status !== "ready" || !profile) {
    const notFound = status === "notfound";
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 120px" }}>
        {backLink}
        <div style={{ ...cardStyle, textAlign: "center" }}>
          <p style={{ margin: 0, fontSize: 38 }}>{notFound ? "🔎" : "⚠️"}</p>
          <h1 style={{ margin: "8px 0 0", fontSize: 20, fontWeight: 800 }}>
            {notFound ? "Perfil no encontrado" : "No se pudo cargar el perfil"}
          </h1>
          <p style={{ margin: "8px 0 16px", fontSize: 13, color: C.muted, lineHeight: 1.6 }}>
            {notFound
              ? "No existe ninguna cuenta con ese nombre (o cambió)."
              : "Inténtalo de nuevo en unos segundos."}
          </p>
          <Link
            href="/ranking"
            className="bounce-click"
            style={{
              display: "inline-block",
              padding: "10px 18px",
              borderRadius: 10,
              background: C.gold,
              color: "#000",
              fontWeight: 700,
              textDecoration: "none",
              fontSize: 14,
            }}
          >
            Ir al ranking
          </Link>
        </div>
      </div>
    );
  }

  const pointAvg = averageInterval(
    profile.firstPointAt,
    profile.lastPointAt,
    profile.pointClaims
  );
  const codeAvg = averageInterval(
    profile.codes.firstAt,
    profile.codes.lastAt,
    profile.codes.total
  );

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "20px 16px 120px" }}>
      {backLink}

      {/* Cabecera del perfil */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 15,
          padding: 18,
          borderRadius: 18,
          background:
            "linear-gradient(135deg, rgba(250,204,21,0.13), rgba(99,102,241,0.09))",
          border: "1px solid rgba(250,204,21,0.28)",
        }}
      >
        <div
          style={{
            width: 70,
            height: 70,
            borderRadius: "50%",
            overflow: "hidden",
            border: `2px solid ${C.gold}`,
            background: "#0b0c10",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {profile.profilePhoto ? (
            <img
              src={profile.profilePhoto}
              alt={`Foto de ${profile.username}`}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <span style={{ fontSize: 32 }}>👤</span>
          )}
        </div>
        <div style={{ minWidth: 0 }}>
          <p
            style={{
              margin: 0,
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: 1.3,
              color: C.gold,
            }}
          >
            PERFIL PÚBLICO
          </p>
          <h1
            style={{
              margin: "3px 0 0",
              fontSize: 22,
              fontWeight: 800,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {profile.username}
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: C.muted }}>
            Puntos, racha y códigos con su hora.
          </p>
        </div>
      </div>

      {/* Totales */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 8,
          marginTop: 12,
        }}
      >
        <Stat icon="🏆" label="Puntos" value={profile.points} />
        <Stat
          icon="🔥"
          label={`Racha / ${MISSION_DAYS}`}
          value={profile.missions.completedDays}
        />
        <Stat icon="🎁" label="Códigos" value={profile.codes.total} />
      </div>

      {/* Puntos del ranking */}
      <section style={{ marginTop: 28 }}>
        <h2 style={{ margin: "0 0 5px", fontSize: 16, fontWeight: 800, color: C.gold }}>
          🏆 Puntos obtenidos
        </h2>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: C.muted, lineHeight: 1.6 }}>
          {profile.points} punto{profile.points !== 1 ? "s" : ""} en total
          {profile.pointClaims > 0
            ? ` · ${profile.pointClaims} canje${profile.pointClaims !== 1 ? "s" : ""} registrado${
                profile.pointClaims !== 1 ? "s" : ""
              }`
            : ""}
          {pointAvg ? ` · ≈ 1 canje cada ${formatInterval(pointAvg)}` : ""}
          {profile.pointEvents.length < profile.pointClaims
            ? ` · últimos ${profile.pointEvents.length}`
            : ""}
          .
        </p>
        {profile.pointEvents.length === 0 ? (
          <Empty>
            {profile.points > 0
              ? "Los puntos antiguos no tienen hora registrada."
              : "Todavía no ha canjeado ningún código."}
          </Empty>
        ) : (
          <div style={listStyle}>
            {profile.pointEvents.map((ev, i) => (
              <EventRow
                key={`p-${ev.createdAt}-${i}`}
                icon={ev.source === "mision" ? "🔥" : "🏆"}
                title={`+${ev.points} punto${ev.points !== 1 ? "s" : ""}`}
                detail={`${ev.source === "mision" ? "Misión diaria" : "Código canjeado"} · ${formatPointTime(
                  ev.createdAt
                )}`}
                createdAt={ev.createdAt}
                last={i === profile.pointEvents.length - 1}
              />
            ))}
          </div>
        )}
      </section>

      {/* Racha de misiones diarias */}
      <section style={{ marginTop: 28 }}>
        <h2 style={{ margin: "0 0 5px", fontSize: 16, fontWeight: 800, color: C.gold }}>
          🔥 Racha de misiones
        </h2>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: C.muted, lineHeight: 1.6 }}>
          {profile.missions.started
            ? `${profile.missions.completedDays} de ${MISSION_DAYS} días completados · ${profile.missions.totalDone} de ${profile.missions.totalMissions} misiones.`
            : "Todavía no ha empezado la racha de 7 días."}
        </p>
        {profile.missions.started ? (
          <div style={listStyle}>
            <div style={{ ...rowStyle, gap: 7, flexWrap: "wrap" }}>
              {Array.from({ length: MISSION_DAYS }, (_, index) => {
                const day = index + 1;
                const done = day <= profile.missions.completedDays;
                return (
                  <span
                    key={day}
                    title={`Día ${day}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "6px 8px",
                      borderRadius: 10,
                      border: `1px solid ${
                        done ? "rgba(250,204,21,0.35)" : C.border
                      }`,
                      background: done
                        ? "rgba(250,204,21,0.1)"
                        : "rgba(255,255,255,0.02)",
                      color: done ? C.gold : C.dim,
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    <span aria-hidden="true">{done ? "🔥" : "🕯️"}</span>
                    D{day}
                  </span>
                );
              })}
            </div>
            <div style={{ ...rowStyle, borderTop: `1px solid ${C.border}` }}>
              <span style={{ fontSize: 17 }} aria-hidden="true">
                {missionRewardIcon(profile.missions.reward)}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={rowTitleStyle}>
                  Recompensa: {missionRewardLabel(profile.missions.reward)}
                </p>
                <p style={rowSubStyle}>
                  {profile.missions.completed
                    ? profile.missions.rewardStatus === "delivered"
                      ? "Entregada"
                      : "En revisión"
                    : "Se registra al completar los 7 días"}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <Empty>La racha empieza al elegir 80 Robux o 100 diamantes.</Empty>
        )}
      </section>

      {/* Códigos obtenidos */}
      <section style={{ marginTop: 28 }}>
        <h2 style={{ margin: "0 0 5px", fontSize: 16, fontWeight: 800, color: C.gold }}>
          🎁 Códigos obtenidos
        </h2>
        <p style={{ margin: "0 0 12px", fontSize: 12, color: C.muted, lineHeight: 1.6 }}>
          {profile.codes.total} código{profile.codes.total !== 1 ? "s" : ""}
          {profile.codes.total > 0
            ? ` · ${profile.codes.ranking} para el ranking`
            : ""}
          {codeAvg ? ` · ≈ 1 código cada ${formatInterval(codeAvg)}` : ""}
          {profile.codes.events.length < profile.codes.total
            ? ` · últimos ${profile.codes.events.length}`
            : ""}
          .
        </p>
        {profile.codes.events.length === 0 ? (
          <Empty>Todavía no ha conseguido códigos con los anuncios.</Empty>
        ) : (
          <div style={listStyle}>
            {profile.codes.events.map((ev, i) => (
              <EventRow
                key={`c-${ev.createdAt}-${i}`}
                icon="🎟️"
                title="Código de alpha"
                detail={`Obtenido ${formatPointTime(ev.createdAt)}`}
                createdAt={ev.createdAt}
                last={i === profile.codes.events.length - 1}
              />
            ))}
          </div>
        )}
      </section>

      <p
        style={{
          margin: "26px 0 0",
          fontSize: 11,
          color: C.dim,
          lineHeight: 1.7,
          textAlign: "center",
        }}
      >
        Las horas están en tu hora local. El historial de puntos empieza con el
        registro de canjes; los puntos anteriores no tienen hora guardada. Los
        códigos nunca se muestran: son privados y de un solo uso.
      </p>
    </div>
  );
}
