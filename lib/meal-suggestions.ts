const suggestions = [
  ["Roti Paneer Sabji Meal","Roti served with paneer sabji.","CHEESE"],
  ["Roti Paneer Butter Masala","Roti paired with paneer butter masala.","CHEESE"],
  ["Paneer Rice Bowl","Rice topped with paneer curry.","CHEESE"],
  ["Palak Paneer with Roti","Paneer in a spinach gravy served with roti.","CHEESE"],
  ["Roti Sabji Meal","Roti served with vegetable sabji.","BASE"],
  ["Dal Rice Meal","Rice served with dal.","BASE"],
  ["Dalma Rice Meal","Rice served with Odia dalma, a lentil and vegetable dish.","BASE"],
  ["Rajma Rice Meal","Kidney bean curry served with rice.","BASE"],
  ["Chole Roti Meal","Chickpea curry served with roti.","BASE"],
  ["Idli Sambar","Steamed idli served with sambar.","BASE"],
  ["Masala Dosa","Dosa filled with potato masala.","BASE"],
  ["Vegetable Khichdi","Rice and lentils cooked together with vegetables.","BASE"],
  ["Egg Curry Rice Meal","Egg curry served with rice.","EGG"],
  ["Chicken Curry Rice Meal","Chicken curry served with rice.","CHICKEN"],
  ["Desi Chicken Roti Meal","Desi chicken curry served with roti.","DESI_CHICKEN"],
  ["Mutton Curry Rice Meal","Mutton curry served with rice.","MUTTON"],
  ["Mushroom Masala Roti Meal","Mushroom masala served with roti.","MUSHROOM"],
  ["Fish Curry Rice Meal","Fish curry served with rice.","SEAFOOD"],
] as const;

export function mealSuggestions(value: string) {
  const words = value.toLowerCase().replace(/\bchapati\b/g,"roti").replace(/\bsabzi\b/g,"sabji")
    .split(/[^a-z0-9]+/).filter(word=>word && !["and","with","meal"].includes(word));
  if (!words.length || words.join("").length < 2) return [];
  return suggestions.filter(([name])=>{
    const tokens=name.toLowerCase().split(" ");
    return words.every(word=>tokens.some(token=>token.startsWith(word)));
  }).slice(0,3);
}
