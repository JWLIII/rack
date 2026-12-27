// The owner's answers about possible duplicates and typos in the starter list.
// "Standing barbell military" and "Barbell military" were confirmed as different exercises.
/** duplicate id -> the id that is kept */
export const MERGED: Record<string, string> = {
  'ex-cardio-row-45-2': 'ex-cardio-row-45', // Row 45 -> Row :45
  'ex-chest-dumbbell-press-incline': 'ex-chest-incline-dumbbell',
  'ex-triceps-push-backs-dumbbell': 'ex-triceps-dumbbell-push-backs',
  'ex-back-weighted-chin-up': 'ex-back-chin-ups-underhand-weighted'
};
/** id -> corrected name */
export const RENAMED: Record<string, string> = {
  'ex-back-landline-row-side-grip': 'Landmine row side grip',
  'ex-abs-ball-plant-pushup-position': 'Ball plank pushup position'
};
