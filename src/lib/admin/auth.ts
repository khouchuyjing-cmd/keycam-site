import { getSupabase } from '../supabase';
import type { SupabaseClient } from '@supabase/supabase-js';

const loginView = () => document.getElementById('loginView')!;
const adminView = () => document.getElementById('adminView')!;
const loginForm = () => document.getElementById('loginForm') as HTMLFormElement;
const loginError = () => document.getElementById('loginError') as HTMLElement;
const loginSubmit = () => document.getElementById('loginSubmit') as HTMLButtonElement;
const loginEmail = () => document.getElementById('loginEmail') as HTMLInputElement;
const loginPassword = () => document.getElementById('loginPassword') as HTMLInputElement;
const signOutBtn = () => document.getElementById('signOutBtn') as HTMLButtonElement;

const IDLE_LIMIT_MS = 10 * 60 * 1000;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let supabase: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!supabase) supabase = getSupabase();
  return supabase;
}

export function showAdmin(): void {
  loginView().style.display = 'none';
  adminView().style.display = 'block';
  startIdleTimer();
}

export function showLogin(): void {
  adminView().style.display = 'none';
  loginView().style.display = 'flex';
  stopIdleTimer();
}

export async function checkSession(): Promise<void> {
  const { data } = await getClient().auth.getSession();
  if (data.session) {
    showAdmin();
  } else {
    showLogin();
  }
}

function startIdleTimer(): void {
  stopIdleTimer();
  idleTimer = setTimeout(async () => {
    await getClient().auth.signOut();
    loginError().textContent = 'Signed out after 10 minutes of inactivity.';
    loginError().style.display = 'block';
    showLogin();
  }, IDLE_LIMIT_MS);
}

function stopIdleTimer(): void {
  if (idleTimer) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
}

const idleEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'] as const;

function onActivity(): void {
  if (adminView().style.display === 'block') {
    startIdleTimer();
  }
}

idleEvents.forEach((evt) => {
  document.addEventListener(evt, onActivity, { passive: true });
});

window.addEventListener('pagehide', () => {
  sessionStorage.clear();
});

window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    checkSession();
  }
});

export function initAuth(): void {
  loginForm().addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError().style.display = 'none';
    loginSubmit().disabled = true;
    loginSubmit().textContent = 'Signing in…';

    const email = loginEmail().value.trim();
    const password = loginPassword().value;

    const { error } = await getClient().auth.signInWithPassword({ email, password });

    loginSubmit().disabled = false;
    loginSubmit().textContent = 'Sign in';

    if (error) {
      loginError().textContent = 'Incorrect email or password.';
      loginError().style.display = 'block';
      return;
    }
    showAdmin();
  });

  signOutBtn().addEventListener('click', async () => {
    await getClient().auth.signOut();
    showLogin();
  });
}