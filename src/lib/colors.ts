// Todos contrastan con el blanco de la marca de «hecho». A partir de la undécima persona se repiten.
const COLORS = [
	'#1f5fd6', '#c9400a', '#c2255c', '#7048c6', '#0b7a75',
	'#8a5a00', '#b3261e', '#3b7a1e', '#a0308f', '#4a5a6a'
];
export const personColor = (id: number) => COLORS[(id - 1) % COLORS.length];
