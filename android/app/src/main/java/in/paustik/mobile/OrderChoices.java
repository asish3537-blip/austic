package in.paustik.mobile;

import org.json.JSONArray;
import org.json.JSONObject;

final class OrderChoices {
  static JSONObject repeatKitchen(JSONArray kitchens, JSONObject previous) {
    String id = previous.optString("id"), name = previous.optString("name");
    for (int i = 0; kitchens != null && i < kitchens.length(); i++) {
      JSONObject kitchen = kitchens.optJSONObject(i);
      if (kitchen == null) continue;
      if (id.isEmpty() ? name.isEmpty() || !name.equals(kitchen.optString("name")) : !id.equals(kitchen.optString("id"))) continue;
      JSONArray meals = kitchen.optJSONArray("meals");
      for (int n = 0; meals != null && n < meals.length(); n++) {
        JSONObject meal = meals.optJSONObject(n);
        if (meal != null && meal.optInt("servings") > 0) return kitchen;
      }
    }
    return null;
  }

  static boolean availableAgain(JSONObject meal, String mealId) {
    return meal != null && !mealId.isEmpty() && mealId.equals(meal.optString("id"))
        && !meal.optString("menuId").isEmpty() && meal.optInt("servings") > 0;
  }

  static String supportReference(String reference) {
    reference = reference.replaceAll("[\\p{Cntrl}]", " ").trim();
    return reference.substring(0, Math.min(80, reference.length()));
  }
}
