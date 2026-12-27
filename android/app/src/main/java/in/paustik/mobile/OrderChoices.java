package in.paustik.mobile;
import org.json.*;
import java.util.*;
final class OrderChoices {
  static SortedSet<String> availablePlanDays(JSONArray meals,String period,int quantity){
    SortedSet<String> dates=new TreeSet<>();
    for(int i=0;meals!=null&&i<meals.length();i++){
      JSONObject m=meals.optJSONObject(i);
      if(m==null||m.optBoolean("oneTimeOnly")||m.optInt("servings")<quantity||
          !period.equals(m.optString("mealPeriod","LUNCH")))continue;
      String date=m.optString("serviceDate");
      if(date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}"))dates.add(date);
    }
    return dates;
  }
  static JSONObject repeatKitchen(JSONArray kitchens,JSONObject previous){
    String id=previous.optString("id"),name=previous.optString("name");
    for(int i=0;kitchens!=null&&i<kitchens.length();i++){
      JSONObject kitchen=kitchens.optJSONObject(i);if(kitchen==null)continue;
      if(id.isEmpty()?name.isEmpty()||!name.equals(kitchen.optString("name")):!id.equals(kitchen.optString("id")))continue;
      JSONArray meals=kitchen.optJSONArray("meals");
      for(int n=0;meals!=null&&n<meals.length();n++)if(meals.optJSONObject(n)!=null&&meals.optJSONObject(n).optInt("servings")>0)return kitchen;
    }
    return null;
  }
  static String supportMessage(String reference){
    return "Hi Paustik, I need help with order "+reference.replaceAll("[\\r\\n\\p{Cntrl}]"," ")+". Please help me with: ";
  }
}
