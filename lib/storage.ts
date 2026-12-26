"use client";

// localStorage 는 비공개 창이나 저장 공간 부족에서 예외를 던진다
export function readLocal(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* 기억하지 못해도 화면은 동작한다 */ }
}
