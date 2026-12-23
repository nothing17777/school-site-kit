// Original illustrations. Colours come from the theme through CSS classes, so both themes share them.
import { raw } from './html.ts';

// The logo: a seed head blown like a whistle.
export const logo = raw(`<svg class="logo" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="20" class="f-primary"/><g class="s-sun" stroke-width="2.4" stroke-linecap="round"><path d="M20 30V19M20 19l-8-5M20 19l8-5M20 19V9M20 19l-9 3M20 19l9 3"/></g><g class="f-sun"><circle cx="11" cy="13" r="2.6"/><circle cx="29" cy="13" r="2.6"/><circle cx="20" cy="8" r="2.6"/><circle cx="10" cy="22.5" r="2.2"/><circle cx="30" cy="22.5" r="2.2"/></g></svg>`);

const window_ = (x: number, y: number) => `<path d="M${x} ${y}h22v26h-22z" class="f-sky"/><path d="M${x + 11} ${y}v26M${x} ${y + 13}h22" class="s-card" stroke-width="2"/>`;

export const hillside = raw(`<svg class="hero-art" viewBox="0 0 480 280" aria-hidden="true" focusable="false">
<rect width="480" height="280" rx="24" class="f-sky"/>
<circle cx="392" cy="70" r="34" class="f-sun"/>
<path d="M0 190Q110 120 250 180T480 165V256a24 24 0 0 1-24 24H24A24 24 0 0 1 0 256Z" class="f-hill"/>
<path d="M150 100h150v110H150z" class="f-card"/>
<path d="M138 105l87-55 87 55z" class="f-primary"/>
<circle cx="225" cy="88" r="13" class="f-card"/><path d="M225 80v8h6" fill="none" class="s-ink" stroke-width="2.5"/>
${window_(165, 120)}${window_(263, 120)}${window_(165, 165)}${window_(263, 165)}
<path d="M208 210v-42a17 17 0 0 1 34 0v42z" class="f-accent"/>
<path d="M225 210q-20 28-75 70h100q-22-35-10-70z" class="f-card" opacity=".75"/>
<g class="s-ink" stroke-width="4" stroke-linecap="round"><path d="M80 215v-40M405 225v-48"/></g>
<circle cx="80" cy="160" r="26" class="f-primary"/><circle cx="405" cy="160" r="32" class="f-primary"/>
<g class="s-primary" stroke-width="2" fill="none"><path d="M40 260v-28M58 266v-22M430 262v-26"/></g>
<g class="f-accent"><circle cx="40" cy="230" r="8"/><circle cx="58" cy="242" r="6"/><circle cx="430" cy="234" r="7"/></g>
</svg>`);
