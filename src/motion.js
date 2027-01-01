// How much of the way to its goal something moves in `ms`, if it moves by `share` of the way in a sixtieth of a second.
// So a movement takes the same time on a screen with 60 pictures a second and on one with 360.
export const shareIn = (ms, share) => 1 - (1 - share) ** ((Math.max(0, ms) * 60) / 1000);
