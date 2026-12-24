"use client";
import GoogleButton from "./GoogleButton";

export default function GoogleBlock() {
  return (
    <>
      <GoogleButton label="Continuer avec Google" />
      <div className="my-4 flex items-center gap-3 text-sm text-[var(--mut)]">
        <span className="h-px flex-1 bg-[var(--line)]" />ou continuer avec l’email<span className="h-px flex-1 bg-[var(--line)]" />
      </div>
    </>
  );
}
