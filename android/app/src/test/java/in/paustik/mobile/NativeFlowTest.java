package in.paustik.mobile;

import static org.junit.Assert.*;
import android.app.AlertDialog;
import android.content.Context;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.Spinner;
import org.json.*;
import org.junit.*;
import org.junit.runner.RunWith;
import org.robolectric.*;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.annotation.*;
import org.robolectric.shadows.*;
import org.robolectric.annotation.Implementation;
import org.robolectric.annotation.Implements;
import com.razorpay.Checkout;
import android.app.Activity;
import java.lang.reflect.Field;
import java.util.*;

@RunWith(RobolectricTestRunner.class)
@Config(sdk=34,shadows={NativeFlowTest.TestCheckoutShadow.class})
@LooperMode(LooperMode.Mode.PAUSED)
public class NativeFlowTest {
    @Test public void customerHomeUsesEqualCardsAndThreeTilesBeforeLowerLocation() throws Exception {
        inject("api",new FixtureApi(app){@Override JSONObject get(String path)throws Exception{if(path.startsWith("/api/customer/wallet"))return new JSONObject().put("balance",0);return super.get(path);}});
        inject("user",new JSONObject().put("role","CUSTOMER").put("name","Test customer"));
        inject("practiceMode",false);
        JSONArray meals=new JSONArray();
        for(int i=0;i<3;i++)meals.put(new JSONObject().put("menuId","id-"+i).put("name",i==0?"Short meal":"A longer meal name "+i).put("tier","BASE").put("serviceDate","2026-12-28").put("servings",4).put("price",69).put("oneTimeOnly",true).put("mealPeriod","LUNCH"));
        JSONObject data=new JSONObject().put("kitchens",new JSONArray().put(new JSONObject().put("id","kitchen").put("name","Kitchen").put("canDeliver",true).put("meals",meals))).put("hasDeliveryPin",true);
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("renderMenuHome",JSONObject.class);method.setAccessible(true);method.invoke(app,data);
        ViewGroup row=(ViewGroup)view("home-card-row"),tiles=(ViewGroup)view("home-image-menu");
        assertTrue(row.getChildCount()>=2);assertEquals(3,tiles.getChildCount());
        View railScroll=(View)row.getParent();
        assertSame(railScroll.getParent(),tiles.getParent());
        assertTrue(((ViewGroup)tiles.getParent()).indexOfChild(railScroll)<((ViewGroup)tiles.getParent()).indexOfChild(tiles));
        View earn=view("action:Earn with Paustik");
        assertTrue(earn instanceof ViewGroup);
        assertTrue(earn.getBackground() instanceof android.graphics.drawable.GradientDrawable);
        assertTrue(((ViewGroup)tiles.getParent()).indexOfChild(earn)>((ViewGroup)tiles.getParent()).indexOfChild(tiles));
        assertTrue(((ViewGroup)tiles.getParent()).indexOfChild(tiles)<((ViewGroup)tiles.getParent()).indexOfChild(view("action:Check delivery address")));
        for(int i=0;i<3;i++)assertEquals(1f,((android.widget.LinearLayout.LayoutParams)tiles.getChildAt(i).getLayoutParams()).weight,0f);
        assertNotNull(view("action:View details"));
        click("home-image:subscription");
        assertNotNull(view("home-image:once"));
        assertNull(find(app.getWindow().getDecorView(),"action:View details"));
    }

    @Test public void mealPhotosShowTheScheduledPeriodInTheTopCorner() throws Exception {
        java.lang.reflect.Method photo = KitchenActivity.class.getDeclaredMethod("foodImage", JSONObject.class);
        photo.setAccessible(true);
        for (String period : new String[]{"BREAKFAST","LUNCH","DINNER"}) {
            photo.invoke(app, new JSONObject().put("tier","BASE").put("mealPeriod",period));
            android.widget.TextView badge = (android.widget.TextView)view("meal-period:" + period);
            assertEquals(period, badge.getText().toString().toUpperCase(Locale.US));
            android.widget.FrameLayout.LayoutParams pos = (android.widget.FrameLayout.LayoutParams)badge.getLayoutParams();
            assertEquals(android.view.Gravity.TOP | android.view.Gravity.START, pos.gravity);
        }
    }

    @Test public void welcomeArtworkIsBundledAndDisplayedOnFirstLaunch() {
        ViewGroup root = app.findViewById(android.R.id.content);
        android.widget.ImageView image = root.findViewWithTag(R.drawable.paustik_delivery);
        assertNotNull(image);
        assertNotNull(image.getDrawable());
        assertNotNull(view("action:Sign in"));
        assertNull(find(app.getWindow().getDecorView(),"action:Try a practice order"));
        assertNotNull(view("action:ASAP Delivery"));
    }

    @Test public void subscriptionRequiresDatesAndExplicitMealsBeforeAnyQuote()throws Exception{
        FixtureApi api=new FixtureApi(app);inject("api",api);inject("user",new JSONObject().put("role","CUSTOMER"));inject("practiceMode",false);
        JSONArray menus=new JSONArray();for(int i=1;i<=3;i++)menus.put(new JSONObject().put("menuId","day-"+i).put("name","Meal "+i).put("serviceDate","2026-12-0"+i).put("servings",5).put("price",99));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("subscriptionDates",JSONObject.class);method.setAccessible(true);method.invoke(app,new JSONObject().put("name","Kitchen").put("meals",menus));
        for(int i=1;i<=3;i++)((android.widget.CheckBox)view("subscription-date:2026-12-0"+i)).performClick();
        click("action:Review selected meal days");assertNull(api.lastPayload);
        Field noticeField=KitchenActivity.class.getDeclaredField("notice");noticeField.setAccessible(true);assertTrue(((android.widget.TextView)noticeField.get(app)).getText().toString().contains("Choose one meal for each selected date"));
    }

    @Test public void nativeSubscriptionCountsOnlyDistinctStockedRegularDates()throws Exception{
        JSONArray menus=new JSONArray();
        for(int i=1;i<=7;i++)menus.put(new JSONObject().put("serviceDate","2026-12-0"+i).put("servings",5).put("mealPeriod","LUNCH"));
        menus.put(new JSONObject().put("serviceDate","2026-12-08").put("servings",5).put("oneTimeOnly",true));
        menus.put(new JSONObject().put("serviceDate","2026-12-09").put("servings",0));
        menus.put(new JSONObject().put("serviceDate","2026-12-01").put("servings",5));
        assertEquals(7,OrderChoices.availablePlanDays(menus,"LUNCH",1).size());
        assertEquals(0,OrderChoices.availablePlanDays(menus,"LUNCH",6).size());
        assertEquals(0,OrderChoices.availablePlanDays(menus,"DINNER",1).size());
    }
    @Test public void repeatOrderFetchesCurrentStockAndDoesNotPlaceAnOrder()throws Exception{
        FixtureApi api=new FixtureApi(app){@Override JSONObject get(String path)throws Exception{
            assertEquals("/api/mobile/workspace",path);
            JSONObject meal=new JSONObject().put("name","Fresh menu").put("price",123).put("servings",2);
            return new JSONObject().put("kitchens",new JSONArray().put(new JSONObject().put("id","fresh").put("name","Kitchen").put("meals",new JSONArray().put(meal))));
        }};
        inject("api",api);inject("user",new JSONObject().put("role","CUSTOMER"));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("repeatOrder",JSONObject.class);method.setAccessible(true);method.invoke(app,new JSONObject().put("quantity",8).put("kitchen",new JSONObject().put("id","fresh")));
        idleUntil("action:View details");assertNull(api.lastPayload);
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();click("action:View details");
        assertEquals(2,((Spinner)view("choice:Servings")).getCount());assertNull(api.lastPayload);
    }
    @Test public void repeatMenuRequiresMatchingKitchenAndCurrentStock()throws Exception{
        JSONArray kitchens=new JSONArray().put(new JSONObject().put("id","new").put("name","Same name").put("meals",new JSONArray().put(new JSONObject().put("servings",2))));
        assertNull(OrderChoices.repeatKitchen(kitchens,new JSONObject().put("id","old").put("name","Same name")));
        assertNotNull(OrderChoices.repeatKitchen(kitchens,new JSONObject().put("id","new")));
        kitchens.getJSONObject(0).getJSONArray("meals").getJSONObject(0).put("servings",0);
        assertNull(OrderChoices.repeatKitchen(kitchens,new JSONObject().put("id","new")));
    }
    @Test public void orderHelpPreparesEmailWithOrderReferenceWithoutSending()throws Exception{
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("orderHelp",JSONObject.class);method.setAccessible(true);method.invoke(app,new JSONObject().put("orderNumber","PS-333"));
        assertNull(Shadows.shadowOf(app).getNextStartedActivity());
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_NEUTRAL).performClick();
        ShadowLooper.idleMainLooper();
        android.content.Intent intent=Shadows.shadowOf(app).getNextStartedActivity();assertEquals(android.content.Intent.ACTION_SENDTO,intent.getAction());assertTrue(intent.getDataString().contains("PS-333"));
    }
    @Test public void emptyMenuOffersKitchenDiscoveryWithoutMeaninglessFilterReset()throws Exception{
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("menu",JSONObject.class);method.setAccessible(true);method.invoke(app,new JSONObject().put("name","Paused kitchen").put("meals",new JSONArray()));
        assertNotNull(view("action:Find kitchens"));assertEquals(0,count(app.getWindow().getDecorView(),"action:Clear filters"));
    }
    @Test public void timelinePlacesPhotosInsidePreparationAndHandoverSteps()throws Exception{
        android.graphics.Bitmap bitmap=android.graphics.Bitmap.createBitmap(2,2,android.graphics.Bitmap.Config.ARGB_8888);
        java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();bitmap.compress(android.graphics.Bitmap.CompressFormat.PNG,100,bytes);
        String pixels=android.util.Base64.encodeToString(bytes.toByteArray(),android.util.Base64.NO_WRAP);
        JSONArray photos=new JSONArray().put(new JSONObject().put("stage","PREPARED").put("pixels",pixels)).put(new JSONObject().put("stage","HANDOVER").put("pixels",pixels));
        JSONObject data=new JSONObject().put("orderStatus","OUT_FOR_DELIVERY").put("photoData",new JSONObject().put("photos",photos));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("renderOrderTimeline",JSONObject.class,JSONObject.class,boolean.class);method.setAccessible(true);method.invoke(app,data,new JSONObject(),false);
        View preparation=view("timeline:PREPARING"),preparedPhoto=view("photo:PREPARED"),ready=view("timeline:READY_FOR_PICKUP"),handoverPhoto=view("photo:HANDOVER");
        ViewGroup parent=(ViewGroup)preparation.getParent();
        assertTrue(parent.indexOfChild(preparation)<parent.indexOfChild(preparedPhoto));assertTrue(parent.indexOfChild(preparedPhoto)<parent.indexOfChild(ready));assertTrue(parent.indexOfChild(ready)<parent.indexOfChild(handoverPhoto));
        assertEquals("current",view("timeline:OUT_FOR_DELIVERY").getContentDescription());
    }
    @Test public void emptyAllergensNeverClaimAllergenFree()throws Exception{
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("mealDetails",JSONObject.class);method.setAccessible(true);method.invoke(app,new JSONObject().put("allergens",new JSONArray()));
        String message=((android.widget.TextView)ShadowAlertDialog.getLatestAlertDialog().findViewById(android.R.id.message)).getText().toString();assertTrue(message.contains("does not mean allergen-free"));
    }
    @Test public void timelineDoesNotInventSkippedTimestampsOrAdvanceCancelledOrders()throws Exception{
        java.util.List<OrderTimeline.Step> steps=OrderTimeline.build("OUT_FOR_DELIVERY",new JSONArray().put(new JSONObject().put("status","ORDER_PLACED").put("at","2026-11-28T10:00:00Z")));
        assertEquals("current",steps.get(5).state);assertEquals("passed",steps.get(2).state);assertEquals("",steps.get(2).at);
        assertEquals("PREPARED",steps.get(2).photo);assertEquals("HANDOVER",steps.get(3).photo);
        assertEquals("stopped",OrderTimeline.build("CANCELLED",new JSONArray()).get(2).state);
    }
    @Test public void menuShowsKnownIngredientsAndAllergens()throws Exception{
        JSONObject meal=new JSONObject().put("name","Paneer meal").put("servings",2).put("ingredients",new JSONArray().put("Paneer")).put("allergens",new JSONArray().put("Milk"));
        JSONObject kitchen=new JSONObject().put("name","Kitchen").put("meals",new JSONArray().put(meal));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("menu",JSONObject.class);method.setAccessible(true);method.invoke(app,kitchen);
        click("action:View details");click("action:Ingredients & allergens");
        String message=((android.widget.TextView)ShadowAlertDialog.getLatestAlertDialog().findViewById(android.R.id.message)).getText().toString();
        assertTrue(message.contains("Paneer"));assertTrue(message.contains("Milk"));
    }
    private void openPhotos(FixtureApi fixture)throws Exception{
        inject("api",fixture);
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("orderPhotos",JSONObject.class);method.setAccessible(true);
        method.invoke(app,new JSONObject().put("id",FixtureApi.PILOT_ID).put("orderNumber","LOCAL-PHOTO"));
        idleUntil("action:Refresh photos");
    }
    @Test public void customerSeesBothPrivateOrderPhotoStages()throws Exception{
        openPhotos(new FixtureApi(app){
            @Override JSONObject get(String path)throws Exception{
                if(path.startsWith("/api/order-photos?"))return new JSONObject().put("photos",new JSONArray().put(new JSONObject().put("stage","PREPARED").put("createdAt","2026-11-28T10:00:00Z")).put(new JSONObject().put("stage","HANDOVER").put("createdAt","2026-11-28T10:10:00Z")));
                return super.get(path);
            }
            @Override byte[] orderPhoto(String id,String stage)throws Exception{
                assertEquals(PILOT_ID,id);
                android.graphics.Bitmap image=android.graphics.Bitmap.createBitmap(2,2,android.graphics.Bitmap.Config.ARGB_8888);
                java.io.ByteArrayOutputStream bytes=new java.io.ByteArrayOutputStream();image.compress(android.graphics.Bitmap.CompressFormat.PNG,100,bytes);return bytes.toByteArray();
            }
        });
        assertNotNull(view("photo:PREPARED"));assertNotNull(view("photo:HANDOVER"));
    }
    @Test public void missingOrderPhotosDoNotShowInventedEvidence()throws Exception{
        openPhotos(new FixtureApi(app){@Override JSONObject get(String path)throws Exception{return new JSONObject().put("photos",new JSONArray());}});
        assertEquals(0,count(app.getWindow().getDecorView(),"photo:PREPARED"));assertEquals(0,count(app.getWindow().getDecorView(),"photo:HANDOVER"));
        assertNotNull(view("action:Track order"));
    }
    @Test public void unavailablePhotoCanBeRetriedWithoutLosingTracking()throws Exception{
        openPhotos(new FixtureApi(app){
            @Override JSONObject get(String path)throws Exception{return new JSONObject().put("photos",new JSONArray().put(new JSONObject().put("stage","PREPARED")));}
            @Override byte[] orderPhoto(String id,String stage)throws Exception{throw new NativeApi.Failure(404,"Unavailable");}
        });
        assertEquals(0,count(app.getWindow().getDecorView(),"photo:PREPARED"));
        assertNotNull(view("action:Refresh photos"));assertNotNull(view("action:Track order"));
    }
    @Test public void soldOutMealsCannotBeSelected()throws Exception{
        JSONObject meal=new JSONObject().put("name","Sold-out meal").put("servings",0).put("category","VEGETARIAN");
        JSONObject kitchen=new JSONObject().put("name","Test kitchen").put("meals",new JSONArray().put(meal));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("menu",JSONObject.class);method.setAccessible(true);method.invoke(app,kitchen);
        click("action:View details");
        assertEquals(0,count(app.getWindow().getDecorView(),"action:Review order"));
    }
    @Test public void servingsDoNotExceedPublishedStock()throws Exception{
        JSONObject meal=new JSONObject().put("name","Limited meal").put("servings",2);
        inject("practiceMode",true);
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("meal",JSONObject.class,JSONObject.class,boolean.class,int.class,String.class);method.setAccessible(true);method.invoke(app,new JSONObject(),meal,false,0,"");
        assertEquals(2,((Spinner)view("choice:Servings")).getCount());
    }
    @Test public void emptyDietFilterCanBeCleared()throws Exception{
        JSONObject meal=new JSONObject().put("name","Vegetarian meal").put("servings",2).put("category","VEGETARIAN");
        JSONObject kitchen=new JSONObject().put("name","Test kitchen").put("meals",new JSONArray().put(meal));
        java.lang.reflect.Method method=KitchenActivity.class.getDeclaredMethod("menu",JSONObject.class,int.class,boolean.class,String.class);method.setAccessible(true);method.invoke(app,kitchen,2,false,"");
        assertEquals(0,count(app.getWindow().getDecorView(),"action:View details"));
        click("action:Clear filters");
        assertEquals(1,count(app.getWindow().getDecorView(),"action:View details"));
    }
    private ActivityController<KitchenActivity> controller;
    private KitchenActivity app;
    @Before public void setup(){TestCheckoutShadow.options=null;TestCheckoutShadow.key=null;controller=Robolectric.buildActivity(KitchenActivity.class).setup();app=controller.get();}
    @After public void close(){controller.pause().stop().destroy();}
    private View find(View parent,String tag){if(tag.equals(parent.getTag()))return parent;if(parent instanceof ViewGroup){ViewGroup g=(ViewGroup)parent;for(int i=0;i<g.getChildCount();i++){View child=find(g.getChildAt(i),tag);if(child!=null)return child;}}return null;}
    private View view(String tag){View result=find(app.getWindow().getDecorView(),tag);assertNotNull("Missing native control: "+tag,result);return result;}
    private void click(String tag){view(tag).performClick();ShadowLooper.idleMainLooper();}
    private void reopenLogin()throws Exception{java.lang.reflect.Method m=KitchenActivity.class.getDeclaredMethod("signIn");m.setAccessible(true);m.invoke(app);}
    private void openPractice(){try{inject("practiceMode",true);app.onBackPressed();}catch(Exception ex){throw new AssertionError(ex);}}
    private void field(String name,String value){((EditText)view("field:"+name)).setText(value);}
    private void inject(String field,Object value)throws Exception{Field f=KitchenActivity.class.getDeclaredField(field);f.setAccessible(true);f.set(app,value);}
    private void idleUntil(String tag)throws Exception{for(int i=0;i<150;i++){ShadowLooper.idleMainLooper();if(find(app.getWindow().getDecorView(),tag)!=null)return;Thread.sleep(20);}view(tag);}
    private void loginAs(String role,FixtureApi fixture)throws Exception{inject("api",fixture);inject("user",new JSONObject().put("role",role).put("name","Local tester").put("email","local@example.test"));app.onBackPressed();ShadowLooper.idleMainLooper();}

    @Test public void guestStartsWithoutNetworkOrBrowser(){assertNull(find(app.getWindow().getDecorView(),"action:Menu"));assertNull(find(app.getWindow().getDecorView(),"nav:Paustik Pantry"));assertNotNull(view("action:Mother Kitchen"));assertNotNull(view("action:Sign in"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    private int count(View parent,String tag){int n=tag.equals(parent.getTag())?1:0;if(parent instanceof ViewGroup){ViewGroup group=(ViewGroup)parent;for(int i=0;i<group.getChildCount();i++)n+=count(group.getChildAt(i),tag);}return n;}
    @Test public void practiceListShowsFiveUntilMoreIsRequested(){openPractice();assertEquals(5,count(app.getWindow().getDecorView(),"action:View menu"));click("action:See all practice kitchens");assertEquals(10,count(app.getWindow().getDecorView(),"action:View menu"));}
    @Test public void offlinePracticeCompletesFullOrderJourney()throws Exception{openPractice();click("action:View menu");click("action:View details");click("action:Review order");AlertDialog dialog=ShadowAlertDialog.getLatestAlertDialog();assertNotNull(dialog);dialog.getButton(AlertDialog.BUTTON_POSITIVE).performClick();ShadowLooper.idleMainLooper();assertEquals(1,new PracticeStore(app).orders().length());click("action:Track order");for(int i=0;i<6;i++)click("action:Simulate next stage");assertEquals("DELIVERED",new PracticeStore(app).orders().getJSONObject(0).getString("status"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    @Test public void mealPlanAndQuantityPersistOnDevice()throws Exception{openPractice();click("action:Meal plans");click("action:View subscription menu");click("action:View details");((Spinner)view("choice:Servings")).setSelection(1);((Spinner)view("choice:Meal days")).setSelection(1);click("action:Review order");ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();ShadowLooper.idleMainLooper();JSONObject order=new PracticeStore(app).orders().getJSONObject(0);assertEquals(4,order.getInt("days"));assertEquals("NO_PAYMENT",order.getString("paymentStatus"));assertTrue(order.getJSONArray("items").getString(0).startsWith("2 ×"));}
    @Test public void signInAndSignupAreNativeForms(){assertNotNull(view("field:Username or email"));assertNotNull(view("field:Password"));click("action:Create your account");assertNotNull(view("field:Phone number"));assertNotNull(view("field:Delivery address"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    @Test public void razorpayOnlyUsesFreshQuoteAndCarriesChoiceToConfirmation() throws Exception {
        FixtureApi api = new FixtureApi(app);
        loginAs("CUSTOMER", api);
        idleUntil("action:View menu");
        click("action:View menu");
        click("action:View details");
        click("action:Review order");
        idleUntil("action:Use Razorpay only");
        assertFalse(api.lastPayload.has("skipWallet"));
        click("action:Use Razorpay only");
        idleUntil("action:Use Paustik Pay");
        assertTrue(api.lastPayload.getBoolean("skipWallet"));
        click("action:Place order");
        idleUntil("action:View orders");
        assertTrue(api.lastPayload.getBoolean("skipWallet"));
        assertEquals("second-quote", api.lastPayload.getString("quoteId"));
    }

    @Test public void customerCheckoutUsesServerQuoteAndPreservesItsId()throws Exception{FixtureApi api=new FixtureApi(app);loginAs("CUSTOMER",api);idleUntil("action:View menu");click("action:View menu");click("action:View details");click("action:Review order");idleUntil("action:Place order");click("action:Place order");idleUntil("action:View orders");assertEquals("11111111-1111-4111-8111-111111111111",api.lastPayload.getString("quoteId"));assertEquals("22222222-2222-4222-8222-222222222222",api.lastPayload.getString("menuId"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    @Test public void motherGetsNativePostingAndOrderActions()throws Exception{loginAs("MOTHER",new FixtureApi(app));idleUntil("action:Prepared meal photo");assertNotNull(view("action:Add a meal"));assertNotNull(view("action:One-day special"));click("action:Add a meal");assertNotNull(view("field:Meal name"));assertNotNull(view("action:Save meal"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    @Test public void courierDeclineSendsTheOrderId()throws Exception{FixtureApi api=new FixtureApi(app);loginAs("DELIVERY_AGENT",api);idleUntil("action:Decline offer");click("action:Decline offer");idleUntil("action:Decline offer");for(int i=0;i<50&&api.lastPayload==null;i++){Thread.sleep(20);ShadowLooper.idleMainLooper();}assertEquals("33333333-3333-4333-8333-333333333333",api.lastPayload.getString("orderId"));assertEquals("/api/delivery/offers/decline",api.lastPath);}
    @Test public void offlineLibraryDoesNotContainFakeRatings()throws Exception{JSONArray kitchens=new PracticeStore(app).kitchens();assertEquals(10,kitchens.length());for(int i=0;i<kitchens.length();i++){JSONObject k=kitchens.getJSONObject(i);assertFalse(k.has("rating"));assertTrue(k.getString("name").contains("Practice"));}}
    @Test public void localPracticeDoesNotCreateBrowserOrPaymentIntents(){openPractice();click("action:View menu");click("action:View details");click("action:Review order");ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();assertNull(Shadows.shadowOf(app).getNextStartedActivity());}

    @Test public void emailCodeLoginStaysNative()throws Exception{FixtureApi fixture=new FixtureApi(app);inject("api",fixture);click("action:Email me a sign-in code");field("Email address","local@example.test");click("action:Email me a code");idleUntil("field:Six-digit email code");assertEquals("/api/auth/email-code/request",fixture.lastPath);field("Six-digit email code","123456");click("action:Sign in with code");idleUntil("action:View menu");assertEquals("/api/auth/email-code/verify",fixture.lastPath);assertEquals("123456",fixture.lastPayload.getString("code"));assertNull(Shadows.shadowOf(app).getNextStartedActivity());}
    @Test public void googleOptionHiddenUntilConfigured()throws Exception{inject("api",new FixtureApi(app));reopenLogin();Thread.sleep(50);ShadowLooper.idleMainLooper();assertEquals(0,count(app.getWindow().getDecorView(),"action:Continue with Google"));}
    @Test public void googleOptionAppearsWhenConfigured()throws Exception{inject("api",new FixtureApi(app){@Override JSONObject get(String path)throws Exception{if(path.equals("/api/auth/options"))return new JSONObject().put("google",true);return super.get(path);}});reopenLogin();idleUntil("action:Continue with Google");
        View google = view("action:Continue with Google");
        ViewGroup form = (ViewGroup) google.getParent();
        assertTrue(form.indexOfChild(view("action:Sign in")) > form.indexOfChild(google));
        assertTrue(form.indexOfChild(google) < form.indexOfChild(view("action:Chat with Paustik")));
        assertNull(Shadows.shadowOf(app).getNextStartedActivity());}

    @Implements(Checkout.class)
    public static class TestCheckoutShadow {
        static JSONObject options; static String key;
        @Implementation protected void setKeyID(String value){key=value;}
        @Implementation protected void open(Activity activity,JSONObject value){options=value;}
    }

    @Test public void testingBuildBlocksLiveWritesBeforeNetworking()throws Exception{
        assertTrue(BuildConfig.TEST_PAYMENTS_ONLY);
        for(String path:new String[]{"/api/customer/razorpay","/api/marketplace/orders","/api/mother/menu"}){
            try{new NativeApi(app).call("POST",path,new JSONObject());fail("Live write was allowed");}
            catch(NativeApi.Failure e){assertEquals(403,e.code);}
        }
    }
    @Test public void testCheckoutRejectsLiveOrMalformedProviderData()throws Exception{
        JSONObject valid=new JSONObject("{\"key\":\"rzp_test_Fixture\",\"mode\":\"test\",\"currency\":\"INR\",\"amount\":7800,\"providerOrderId\":\"order_Fixture\"}");
        PaymentSafety.requireTestCheckout(valid);
        for(String field:new String[]{"key","mode","currency","providerOrderId","amount"}){
            JSONObject bad=new JSONObject(valid.toString());bad.put(field,field.equals("amount")?0:"invalid");
            try{PaymentSafety.requireTestCheckout(bad);fail(field);}catch(Exception expected){}
        }
    }
    private void openTestReview(FixtureApi fixture)throws Exception{
        loginAs("CUSTOMER",fixture);idleUntil("action:Test payments & refunds");waitIdle();click("action:Test payments & refunds");idleUntil("action:View Test menu");click("action:View Test menu");click("action:Choose Test meal");
    }
    @Test public void connectedTestCheckoutRequiresAcknowledgementAndDoesNotPrefillPersonalData()throws Exception{
        FixtureApi fixture=new FixtureApi(app);openTestReview(fixture);
        click("action:Review Test order");assertEquals(0,fixture.pilotCheckouts);
        ((android.widget.CheckBox)view("ack:Test checkout")).setChecked(true);click("action:Review Test order");
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();
        for(int i=0;i<150&&TestCheckoutShadow.options==null;i++){Thread.sleep(20);ShadowLooper.idleMainLooper();}
        assertNotNull(TestCheckoutShadow.options);assertTrue(TestCheckoutShadow.key.startsWith("rzp_test_"));
        assertFalse(TestCheckoutShadow.options.has("prefill"));assertEquals(7800,TestCheckoutShadow.options.getInt("amount"));
        assertEquals("/api/pilot",fixture.lastPath);assertTrue(fixture.lastPayload.getBoolean("acknowledged"));
    }
    @Test public void failedTestPaymentShowsReconcileAndUsesThePilotEndpoint()throws Exception{
        FixtureApi fixture=new FixtureApi(app);loginAs("CUSTOMER",fixture);idleUntil("action:View menu");inject("paymentPilot",true);inject("paymentOrder",FixtureApi.PILOT_ID);
        app.onPaymentError(0,"cancelled",null);click("action:Check Test payment");idleUntil("action:View Test menu");
        assertEquals("/api/pilot",fixture.lastPath);assertEquals("reconcile",fixture.lastPayload.getString("action"));assertEquals(FixtureApi.PILOT_ID,fixture.lastPayload.getString("orderId"));
    }
    @Test public void cancelledTestPaymentRequestsRefundAndCanRecheckItsStatus()throws Exception{
        FixtureApi fixture=new FixtureApi(app);fixture.pilotPayment="CAPTURED";fixture.pilotStatus="ORDER_PLACED";
        loginAs("CUSTOMER",fixture);idleUntil("action:Test payments & refunds");waitIdle();click("action:Test payments & refunds");idleUntil("action:Cancel & refund Test payment");click("action:Cancel & refund Test payment");
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();idleUntil("action:Check Test refund");
        assertEquals("advance",fixture.lastPayload.getString("action"));assertEquals("CANCELLED",fixture.lastPayload.getString("status"));
        click("action:Check Test refund");idleUntil("action:View Test menu");
        for(int i=0;i<100&&!fixture.pilotPayment.equals("REFUNDED");i++){Thread.sleep(20);ShadowLooper.idleMainLooper();}
        assertEquals("refund",fixture.lastPayload.getString("action"));assertEquals("REFUNDED",fixture.pilotPayment);
    }
    @Test public void pendingRefundNeverClaimsCompletion()throws Exception{
        assertTrue(PaymentSafety.refundMessage(new JSONObject().put("refundPending",true)).contains("pending"));
        assertTrue(PaymentSafety.refundMessage(new JSONObject().put("refunded",true)).contains("completed"));
    }
    private String launchTestPayment(FixtureApi fixture)throws Exception{
        TestCheckoutShadow.options=null;openTestReview(fixture);((android.widget.CheckBox)view("ack:Test checkout")).setChecked(true);click("action:Review Test order");
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();
        for(int i=0;i<150&&TestCheckoutShadow.options==null;i++){Thread.sleep(20);ShadowLooper.idleMainLooper();}
        assertNotNull(TestCheckoutShadow.options);return fixture.lastPayload.getString("requestKey");
    }
    private void waitIdle()throws Exception{
        Field field=KitchenActivity.class.getDeclaredField("busy");field.setAccessible(true);
        for(int i=0;i<200;i++){ShadowLooper.idleMainLooper();if(!field.getBoolean(app))return;Thread.sleep(20);}fail("Request did not finish");
    }
    @Test public void retryKeepsRequestKeyButCancellationStartsAFreshAttempt()throws Exception{
        FixtureApi fixture=new FixtureApi(app);String first=launchTestPayment(fixture);
        app.onPaymentError(0,"cancelled",null);String retry=launchTestPayment(fixture);assertEquals(first,retry);
        app.onPaymentError(0,"cancelled",null);click("action:Test payments & refunds");idleUntil("action:Cancel unpaid practice order");click("action:Cancel unpaid practice order");
        ShadowAlertDialog.getLatestAlertDialog().getButton(AlertDialog.BUTTON_POSITIVE).performClick();waitIdle();
        assertNotEquals(first,launchTestPayment(fixture));
    }
    @Test public void pendingPaymentContextIsRestoredAfterProcessRecreation()throws Exception{
        FixtureApi fixture=new FixtureApi(app);launchTestPayment(fixture);
        android.os.Bundle state=new android.os.Bundle();app.onSaveInstanceState(state);
        ActivityController<KitchenActivity> recreated=Robolectric.buildActivity(KitchenActivity.class).setup(state);
        try{Field kind=KitchenActivity.class.getDeclaredField("paymentPilot"),order=KitchenActivity.class.getDeclaredField("paymentOrder");kind.setAccessible(true);order.setAccessible(true);assertTrue(kind.getBoolean(recreated.get()));assertEquals(FixtureApi.PILOT_ID,order.get(recreated.get()));}
        finally{recreated.pause().stop().destroy();}
    }

    @Test public void notificationBellOpensRoleInboxWithoutWriting() throws Exception {
        FixtureApi fixture = new FixtureApi(app) {
            @Override JSONObject get(String path) throws Exception {
                if (path.equals("/api/notifications"))
                    return new JSONObject().put("unread",1).put("items",new JSONArray().put(new JSONObject().put("title","Example notification")))
                        .put("activeWork",new JSONArray().put(new JSONObject().put("title","Practice meal")));
                if(path.equals("/api/notifications?ordersOnly=1"))
                    return new JSONObject()
                        .put("activeWork",new JSONArray().put(new JSONObject().put("title","Practice meal")
                        .put("scheduledFor","2026-12-21T07:00:00.000Z").put("paymentStatus","PAID")
                        .put("status","CONFIRMED")));
                return super.get(path);
            }
        };
        loginAs("CUSTOMER",fixture);waitIdle();click("action:Notifications");waitIdle();
        AlertDialog notifications = ShadowAlertDialog.getLatestAlertDialog();
        assertTrue(notifications.getListView().getItemAtPosition(0).toString().contains("Example notification"));
        assertEquals(1,notifications.getListView().getCount());notifications.dismiss();
        click(BuildConfig.TEST_PAYMENTS_ONLY?"nav:Orders":"action:Orders");waitIdle();
        AlertDialog dialog = ShadowAlertDialog.getLatestAlertDialog();
        String row = dialog.getListView().getItemAtPosition(0).toString();
        assertEquals(1,dialog.getListView().getCount());
        // Locale providers vary in day-period case and non-breaking spaces.
        String normalized = row.replace('\u202f',' ').replace('\u00a0',' ').toUpperCase(Locale.ROOT);
        assertTrue(row,normalized.contains("12:30 PM IST"));
        assertTrue(row,row.contains("PAID"));
        assertTrue(row.contains("Practice meal"));assertNull(fixture.lastPayload);
        dialog.dismiss();
    }

    static class FixtureApi extends NativeApi {
        static final String PILOT_ID="55555555-5555-4555-8555-555555555555";
        volatile String pilotPayment="PENDING",pilotStatus="PAYMENT_PENDING";volatile int pilotCheckouts=0;
        volatile JSONObject lastPayload;volatile String lastPath;
        FixtureApi(Context c){super(c);}
        @Override JSONObject get(String path)throws Exception{
            if(path.equals("/api/pilot?role=customer"))return new JSONObject("{\"checkoutReady\":true,\"kitchens\":[{\"id\":\"pilot-kesura\",\"name\":\"Practice kitchen\",\"area\":\"Kesura\",\"meals\":[{\"id\":\"regular\",\"name\":\"Dalma lunch\",\"description\":\"Rice and dalma\",\"price\":69,\"servings\":20}]}]}").put("orders",new JSONArray().put(new JSONObject().put("id",PILOT_ID).put("status",pilotStatus).put("paymentStatus",pilotPayment).put("amountPaise",7800).put("snapshot",new JSONObject().put("mealName","Dalma lunch"))));
            if(path.equals("/api/auth/session"))return new JSONObject().put("user",new JSONObject().put("role","CUSTOMER").put("name","Local tester").put("email","local@example.test"));
            if(path.equals("/api/mobile/workspace")){JSONObject meal=new JSONObject().put("menuId","22222222-2222-4222-8222-222222222222").put("name","Local dalma").put("price",99).put("description","Rice and dalma").put("serviceDate",PracticeStore.date(1)).put("deliveryTime","12:30").put("servings",10);JSONObject kitchen=new JSONObject().put("name","Local kitchen").put("locality","Patia").put("meals",new JSONArray().put(meal));return new JSONObject().put("kitchens",new JSONArray().put(kitchen)).put("orders",new JSONArray()).put("deliveryArea","Patia");}
            if(path.equals("/api/mother/menu"))return new JSONObject("{\"kitchen\":{\"name\":\"Local Mother\",\"approved\":true},\"orders\":[{\"id\":\"local-order\",\"orderNumber\":\"LOCAL-1\",\"status\":\"PREPARING\",\"items\":[\"1 × Dalma\"]}],\"menus\":[],\"earningsRecorded\":10}");
            if(path.equals("/api/delivery/jobs"))return new JSONObject("{\"area\":{\"online\":true,\"city\":\"Bhubaneswar\",\"radiusKm\":25},\"capacity\":{\"mealCapacity\":6},\"assigned\":[],\"upcoming\":[],\"available\":[{\"deliveryId\":\"44444444-4444-4444-8444-444444444444\",\"orderId\":\"33333333-3333-4333-8333-333333333333\",\"orderNumber\":\"LOCAL-1\",\"pickup\":\"Mother\",\"dropoff\":\"Locality\",\"estimatedPay\":15}]}");
            return new JSONObject();
        }
        @Override JSONObject post(String path,JSONObject data)throws Exception{lastPath=path;lastPayload=data;
            if(path.equals("/api/pilot")){
                switch(data.optString("action")){
                    case "checkout":pilotCheckouts++;return new JSONObject().put("orderId",PILOT_ID).put("key","rzp_test_Fixture").put("mode","test").put("currency","INR").put("amount",7800).put("providerOrderId","order_Fixture");
                    case "advance":pilotStatus="CANCELLED";if(pilotPayment.equals("CAPTURED")){pilotPayment="REFUND_PENDING";return new JSONObject().put("refundPending",true);}return new JSONObject().put("updated",true);
                    case "refund":pilotPayment="REFUNDED";return new JSONObject().put("refunded",true);
                    default:return new JSONObject().put("paid",false);
                }
            }
            if(path.equals("/api/checkout/quote"))return new JSONObject().put("eligibleCredit",10).put("skipWallet",data.optBoolean("skipWallet")).put("quoteId",data.optBoolean("skipWallet") ? "second-quote" : "11111111-1111-4111-8111-111111111111").put("subtotal",99).put("deliveryFee",9).put("total",108).put("walletApplied",0).put("amountDue",108);if(path.equals("/api/marketplace/orders"))return new JSONObject().put("orderId","33333333-3333-4333-8333-333333333333").put("message","Local test order");return new JSONObject().put("saved",true);}
    }
}
