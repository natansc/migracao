"use client";

import { useEffect, useState } from "react";

export default function SessionWarning() {
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    const checkSession = () => {
      const token = localStorage.getItem("tm_access_token");
      if (!token) {
        setTimeLeft(null);
        return;
      }

      try {
        const payloadBase64 = token.split('.')[1];
        const decodedJson = Buffer.from(payloadBase64, 'base64').toString();
        const payload = JSON.parse(decodedJson);
        
        const expiration = payload.exp * 1000; 
        const now = Date.now();
        const diff = expiration - now;

        if (diff <= 0) {
          localStorage.removeItem("tm_access_token");
          localStorage.setItem("tm_logout_msg", "Sua sessão expirou.");
          window.location.href = "/login";
        } else {
          setTimeLeft(diff);
        }
      } catch (e) {
        setTimeLeft(null);
      }
    };

    checkSession();
    const interval = setInterval(checkSession, 10000);
    return () => clearInterval(interval);
  }, []);

  if (timeLeft === null || timeLeft > 5 * 60 * 1000) {
    return null;
  }

  const minutes = Math.floor(timeLeft / 60000);
  const seconds = Math.floor((timeLeft % 60000) / 1000);

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[999] flex items-center gap-3 rounded-lg bg-yellow-100 px-4 py-3 text-sm font-semibold text-yellow-800 shadow-lg border border-yellow-300 animate-pulse">
      <span>⚠️ Atenção: Sua sessão vai expirar em {minutes}m {seconds}s.</span>
      <button onClick={() => window.location.reload()} className="bg-yellow-800 text-white px-2 py-1 rounded text-xs hover:bg-yellow-900">
        Renovar
      </button>
    </div>
  );
}