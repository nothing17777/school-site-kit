// The original logo. Its colours come from the theme through CSS classes, so both themes share it.
import { raw } from './html.ts';

// The logo: a seed head blown like a whistle.
export const logo = raw(`<svg class="logo" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="20" class="f-primary"/><g class="s-sun" stroke-width="2.4" stroke-linecap="round"><path d="M20 30V19M20 19l-8-5M20 19l8-5M20 19V9M20 19l-9 3M20 19l9 3"/></g><g class="f-sun"><circle cx="11" cy="13" r="2.6"/><circle cx="29" cy="13" r="2.6"/><circle cx="20" cy="8" r="2.6"/><circle cx="10" cy="22.5" r="2.2"/><circle cx="30" cy="22.5" r="2.2"/></g></svg>`);
