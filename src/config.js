export const WIDTH = 960;
export const HEIGHT = 540;

// Green vignette strength for each Othello tier (0 noble … 4 monster). Creeps up a little within a stage.
export const TIER_GREEN = [0, 0.1, 0.18, 0.26, 0.35];
export const JEALOUS_GREEN = 0x1f8f2f;

export const FONT = { fontFamily: 'Georgia, serif', color: '#e8e2d0' };
export const LIVES = 3;
export const WOUNDS_TO_STOP_IAGO = 6; // stage 5: hits before Iago stops ("I bleed, sir, but not killed")
export const DEBUG = new URLSearchParams(location.search).has('debug'); // ?debug adds N = skip stage, K = lose life
