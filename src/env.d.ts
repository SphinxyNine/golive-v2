/// <reference types="astro/client" />

interface Window {
  turnstile?: { reset(container: HTMLElement): void };
}
