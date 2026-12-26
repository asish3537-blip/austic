import test from "node:test";
import assert from "node:assert/strict";
import {mealSuggestions} from "../lib/meal-suggestions";
test("Odia dishes, alternate word order and meal periods find editable templates",()=>{
 for(const q of ["alu bhindi bhaja","bhindi aloo bhaja","ଭେଣ୍ଡି ଆଳୁ ଭଜା","okra potato"])assert.equal(mealSuggestions(q)[0]?.[0],"Alu Bhindi Bhaja");
 for(const q of ["bhindi baigana tarkari","ଭେଣ୍ଡି ବାଇଗଣ ତରକାରୀ"])assert.equal(mealSuggestions(q)[0]?.[0],"Bhindi Baigana Tarkari");
 assert.match(mealSuggestions("dalma rice papad salad")[0][1],/bhaja/);
 assert.equal(mealSuggestions("chicken burger","BREAKFAST")[0][2],"CHICKEN");
 assert.equal(mealSuggestions("bread sand","BREAKFAST")[0][0],"Bread Sandwich");
 assert.equal(mealSuggestions("कढ़ी चावल")[0][0],"Kadhi Rice");
 assert.equal(mealSuggestions("paneer","BREAKFAST")[0][0],"Paneer Sandwich");
 assert.equal(mealSuggestions("paneer","DINNER")[0][2],"CHEESE");
 assert(mealSuggestions("rice").length<=4);
});
