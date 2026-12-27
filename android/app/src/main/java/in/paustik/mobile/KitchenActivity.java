package in.paustik.mobile;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.location.*;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;
import com.razorpay.PaymentResultWithDataListener;
import java.io.*;
import java.text.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** All core screens are Android views. No website is embedded in the application. */
public final class KitchenActivity extends Activity implements PaymentResultWithDataListener {
  private static final int RED = 0xffb12d38,
      GREEN = 0xff114a3e,
      INK = 0xff402b2d,
      PAPER = 0xfffffaf0;
  private final ExecutorService worker = Executors.newSingleThreadExecutor();
  private final ExecutorService imageWorker = Executors.newSingleThreadExecutor();
  private NativeApi api;
  private PracticeStore practice;
  private JSONObject user, workspace;
  private AlertDialog featurePreviewDialog, riderOfferDialog;
  private final Handler riderHandler = new Handler(Looper.getMainLooper());
  private android.media.ToneGenerator offerTone;
  private boolean riderPolling;
  private final Runnable riderPoll = this::pollRiderOffer;
  private final Runnable riderRing = new Runnable() {
    @Override public void run() {
      if (riderOfferDialog == null || !riderOfferDialog.isShowing()) return;
      if (offerTone == null) {
        try { offerTone = new android.media.ToneGenerator(android.media.AudioManager.STREAM_NOTIFICATION, 85); }
        catch (RuntimeException ignored) { return; }
      }
      offerTone.startTone(android.media.ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 700);
      riderHandler.postDelayed(this, 2400);
    }
  };
  private LinearLayout body;
  private TextView notice;
  private boolean busy, practiceMode;
  private boolean paymentPilot, paymentInProgress;
  private String screen = "home", city = "Bhubaneswar", language = "en", paymentOrder = "";
  private JSONObject translations = new JSONObject();
  private final Map<String, Typeface> fonts = new HashMap<>();
  private EditText latitudeInput, longitudeInput;
  private LocationListener gpsListener;
  private JSONObject selectedKitchen, selectedMeal;
  private String kitchenSearch = "";
  private boolean subscriptionMode;
  private String homeType="all", homePeriod="ALL";
  private int homeDiet=0, homeDelivery=0;
  private int homeLimit=12;
  private String photoOrder, photoStage;

  interface Task {
    JSONObject run() throws Exception;
  }

  interface Done {
    void run(JSONObject data) throws Exception;
  }

  @Override
  public void onCreate(Bundle saved) {
    super.onCreate(saved);
    api = new NativeApi(this);
    practice = new PracticeStore(this);
    language = getPreferences(0).getString("language", "en");
    paymentOrder = getPreferences(0).getString("pendingPaymentOrder", "");
    paymentPilot = getPreferences(0).getBoolean("pendingPaymentPilot", false);
    try {
      translations = new JSONObject(assetText("native-translations.json"));
    } catch (Exception ignored) {
    }
    if (saved != null) {
      practiceMode = saved.getBoolean("practice");
      paymentOrder = saved.getString("paymentOrder", "");
      paymentPilot = saved.getBoolean("paymentPilot", paymentPilot);
      photoOrder = saved.getString("photoOrder");
      photoStage = saved.getString("photoStage");
    }
    if (Build.VERSION.SDK_INT >= 33)
      getOnBackInvokedDispatcher()
          .registerOnBackInvokedCallback(
              android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> back());
    if (api.signedIn()) {
      page("Welcome back");
      request(
          () -> api.get("/api/auth/session"),
          d -> {
            user = d.getJSONObject("user");
            home();
          },
          () -> {
            api.clear();
            user = null;
            home();
          });
    } else home();
  }

  @Override
  public void onSaveInstanceState(Bundle out) {
    out.putBoolean("practice", practiceMode);
    out.putString("paymentOrder", paymentOrder);
    out.putBoolean("paymentPilot", paymentPilot);
    out.putString("photoOrder", photoOrder);
    out.putString("photoStage", photoStage);
    super.onSaveInstanceState(out);
  }

  @Override
  protected void onResume() {
    super.onResume();
    if ("Paustik ASAP Delivery".equals(screen)) riderHandler.post(riderPoll);
  }

  @Override
  protected void onPause() {
    stopRiderAlert();
    if (featurePreviewDialog != null) featurePreviewDialog.dismiss();
    super.onPause();
  }

  @Override
  public void onDestroy() {
    stopGps();
    worker.shutdownNow();
    imageWorker.shutdownNow();
    super.onDestroy();
  }

  @Override
  public void onBackPressed() {
    back();
  }

  private void back() {
    if (paymentInProgress) return;
    if (user == null && !practiceMode && screen.equals("Sign in")) finish();
    else if (!screen.equals("home")) home();
    else finish();
  }

  private Typeface font(boolean bold) {
    String fontKey = language + (bold ? "-bold" : "-regular");
    Typeface face = fonts.get(fontKey);
    if (face == null) {
      String name =
          language.equals("or")
              ? "notosansoriya"
              : language.equals("hi") ? "notosansdevanagari" : "manrope";
      try {
        face = Typeface.createFromAsset(getAssets(), language.equals("en") ? "fonts/PaustikSans-" + (bold ? "Bold" : "Regular") + ".otf" : "fonts/" + name + ".ttf");
      } catch (Exception e) {
        face = Typeface.DEFAULT;
      }
      fonts.put(fontKey, face);
    }
    return language.equals("en") ? face : Build.VERSION.SDK_INT >= 28 ? Typeface.create(face, bold ? 600 : 400, false) : Typeface.create(face, bold ? Typeface.BOLD : Typeface.NORMAL);
  }

  private int dp(int n) {
    return Math.round(getResources().getDisplayMetrics().density * n);
  }

  private String t(String key) {
    if ("hi".equals(language) || "or".equals(language)) {
      boolean hi="hi".equals(language);
      switch(key) {
        case "Order food": return hi?"खाना ऑर्डर करें":"ଖାଦ୍ୟ ଅର୍ଡର କରନ୍ତୁ";
        case "Meal plans": return hi?"भोजन योजनाएँ":"ଭୋଜନ ଯୋଜନା";
        case "Paustik Pantry": return hi?"पौष्टिक पैंट्री":"ପୌଷ୍ଟିକ ପ୍ୟାଣ୍ଟ୍ରି";
        case "Pickles, snacks & packaged foods": return hi?"अचार, नाश्ते और पैक किया खाना":"ଆଚାର, ଜଳଖିଆ ଓ ପ୍ୟାକେଟ୍ ଖାଦ୍ୟ";
        case "Reuse a saved dish": return hi?"सहेजा व्यंजन चुनें":"ସଞ୍ଚିତ ଖାଦ୍ୟ ବାଛନ୍ତୁ";
        case "Schedule saved dish": return hi?"व्यंजन शेड्यूल करें":"ଖାଦ୍ୟର ସମୟ ଧାର୍ଯ୍ୟ କରନ୍ତୁ";
        case "No menu published": return hi?"मेन्यू उपलब्ध नहीं":"ମେନୁ ଉପଲବ୍ଧ ନାହିଁ";
        case "7-day menu": return hi?"७ दिन का मेन्यू":"୭ ଦିନର ମେନୁ";
        case "Pricing & delivery fees": return hi?"कीमत और डिलीवरी शुल्क":"ମୂଲ୍ୟ ଓ ଡେଲିଭରି ଶୁଳ୍କ";
      }
    }
    JSONObject row = translations.optJSONObject(language);
    return (row == null ? key : row.optString(key, key)).replace("ScooFoo", "SCOFOO");
  }

  private static JSONObject j(Object... values) {
    JSONObject d = new JSONObject();
    try {
      for (int i = 0; i < values.length; i += 2)
        d.put(String.valueOf(values[i]), values[i + 1] == null ? JSONObject.NULL : values[i + 1]);
    } catch (Exception e) {
      throw new IllegalArgumentException("Invalid app data");
    }
    return d;
  }

  private static String join(JSONArray values) {
    if (values == null) return "";
    StringBuilder s = new StringBuilder();
    for (int i = 0; i < values.length(); i++) {
      if (i > 0) s.append(", ");
      s.append(values.optString(i));
    }
    return s.toString();
  }

  private String money(double n) {
    return "₹" + String.format(Locale.US, "%.2f", n);
  }

  private String role() {
    return user == null ? "GUEST" : user.optString("role");
  }

  private String assetText(String name) throws Exception {
    try (InputStream in = getAssets().open(name);
        ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      byte[] b = new byte[8192];
      int n;
      while ((n = in.read(b)) != -1) out.write(b, 0, n);
      return out.toString("UTF-8");
    }
  }

  private GradientDrawable shape(int fill) {
    GradientDrawable d = new GradientDrawable();
    d.setColor(fill);
    d.setCornerRadius(dp(17));
    return d;
  }

  private boolean compactCustomerHome() {
    return "home".equals(screen) && !practiceMode && user != null && "CUSTOMER".equals(role());
  }

  private boolean darkCustomerHome() {
    return compactCustomerHome() && (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
  }

  private void page(String title) {
    stopRiderAlert();
    stopGps();
    screen = title.equals("Home") ? "home" : title;
    LinearLayout root = new LinearLayout(this);
    root.setOrientation(1);
    root.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, darkCustomerHome() ? new int[]{0xff243630,0xff302829,0xff21332e} : new int[]{0xfffffaf1, 0xfffffefa, 0xffedf6f0}));
    root.setOnApplyWindowInsetsListener(
        (v, i) -> {
          if (Build.VERSION.SDK_INT >= 30) {
            Insets b =
                i.getInsets(
                    WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime());
            v.setPadding(b.left, b.top, b.right, b.bottom);
          }
          return i;
        });
    LinearLayout header = new LinearLayout(this);
    header.setGravity(Gravity.CENTER_VERTICAL);
    header.setPadding(dp(18), dp(compactCustomerHome()?4:8), dp(18), dp(compactCustomerHome()?4:8));
    if (darkCustomerHome()) header.setBackgroundColor(PAPER);
    ImageView logo = new ImageView(this);
    try {
      logo.setImageBitmap(BitmapFactory.decodeStream(getAssets().open("paustik-logo.png")));
    } catch (Exception ignored) {
    }

    logo.setScaleType(ImageView.ScaleType.FIT_START);
    header.addView(logo, new LinearLayout.LayoutParams(0, dp(48), 1));
    if ("Home".equals(title) && !practiceMode && user!=null && "CUSTOMER".equals(role())) {
      Button searchButton=new Button(this);searchButton.setText("⌕");searchButton.setContentDescription(t("Search kitchens or meals"));searchButton.setTextColor(RED);
      searchButton.setBackground(shape(Color.TRANSPARENT));searchButton.setPadding(0,0,0,0);searchButton.setMinWidth(0);searchButton.setMinimumWidth(0);
      searchButton.setOnClickListener(v->{if(busy||paymentInProgress)return;EditText query=new EditText(this);query.setSingleLine();query.setText(kitchenSearch);query.setHint(t("Search kitchens or meals"));
        new AlertDialog.Builder(this).setTitle(t("Search")).setView(query).setNegativeButton(t("Close"),null)
          .setPositiveButton(t("Search"),(dialog,which)->{kitchenSearch=query.getText().toString().trim();homeLimit=12;if(workspace!=null)renderMenuHome(workspace);else home();}).show();});
      header.addView(searchButton,new LinearLayout.LayoutParams(dp(44),dp(48)));
    }
    if ("Home".equals(title) && !practiceMode) {
      Button menu = new Button(this);
      menu.setText(t("Menu"));
      menu.setTag("action:Menu");
      menu.setTextColor(GREEN);
      menu.setBackground(shape(0x00000000));
      menu.setAllCaps(false);
      menu.setMinWidth(0);
      menu.setMinimumWidth(0);
      menu.setOnClickListener(v -> homeMenu());
      header.addView(menu);
    }
    if (!practiceMode && user != null && Arrays.asList("Home", "Your Mother Kitchen", "Paustik ASAP Delivery").contains(title)) {
      Button bell = new Button(this);
      bell.setTag("action:Notifications");
      bell.setText("🔔");
      bell.setContentDescription(t("Notifications"));
      bell.setPadding(0, 0, 0, 0);
      bell.setBackground(shape(Color.TRANSPARENT));
      bell.setOnClickListener(v -> {
        if (busy || paymentInProgress) { info(t("Loading…")); return; }
        request(() -> api.get("/api/notifications"), data -> {
          if (bell.isAttachedToWindow()) showInbox(data, bell, false);
        });
      });
      header.addView(bell, new LinearLayout.LayoutParams(dp(48), dp(48)));
    }
    Button lang = new Button(this);
    lang.setText(language.equals("or") ? "ଓଡ଼ିଆ" : language.equals("hi") ? "हिन्दी" : "English");
    lang.setAllCaps(false);
    lang.setOnClickListener(
        v ->
            new AlertDialog.Builder(this)
                .setTitle("Language / ଭାଷା")
                .setItems(
                    new String[] {"English", "हिन्दी", "ଓଡ଼ିଆ"},
                    (a, w) -> {
                      language = new String[] {"en", "hi", "or"}[w];
                      getPreferences(0).edit().putString("language", language).apply();
                      if(user!=null&&!practiceMode){final String chosen=language;worker.execute(()->{try{api.post("/api/account/language",j("language",chosen));}catch(Exception ignored){}});}
                      home();
                    })
                .show());
    lang.setTextColor(GREEN);
    lang.setBackground(shape(0x00000000));
    header.addView(lang);
    root.addView(header);
    ScrollView scroll = new ScrollView(this);
    scroll.setVerticalScrollBarEnabled(false);
    scroll.setFillViewport(true);
    body = new LinearLayout(this);
    body.setOrientation(1);
    body.setPadding(dp(16), dp(compactCustomerHome()?2:8), dp(16), dp(20));
    final LinearLayout pageBody = body;
    scroll.addOnLayoutChangeListener((view, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
      int gutter = Math.max(dp(16), (right - left - dp(680)) / 2);
      if (pageBody.getParent() != null && pageBody.getPaddingLeft() != gutter) {
        pageBody.setPadding(gutter, dp(compactCustomerHome()?2:8), gutter, dp(20));
      }
    });
    LinearLayout content = new LinearLayout(this);
    content.setOrientation(LinearLayout.VERTICAL);
    content.addView(body);
    Button website = new Button(this);
    website.setText(t("Explore our website"));
    website.setAllCaps(false);
    website.setOnClickListener(v -> openWebsite());
    if (user != null && !BuildConfig.STORE_DISTRIBUTION && !"CUSTOMER".equals(role())) content.addView(website);
    scroll.addView(content);
    logo.setContentDescription(t("Back to top"));
    logo.setFocusable(true);
    logo.setOnClickListener(v -> {
      scroll.smoothScrollTo(0, 0);
    });
    root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
    if (BuildConfig.TEST_PAYMENTS_ONLY) label("No live payments or real orders", 13, true);
    if (practiceMode) label("ON-DEVICE PRACTICE · No payment or food delivery", 13, true);
    if (!title.equals("Home")) label(title, 27, true);
    notice = label("", 14, false);
    notice.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
    if(compactCustomerHome())notice.setVisibility(View.GONE);
    LinearLayout nav = new LinearLayout(this);
    nav.setPadding(dp(6), dp(6), dp(6), dp(6));
    nav.setBackground(shape(0xffffffff));
    nav.setElevation(dp(7));
    if (BuildConfig.RIDER_ONLY || (!practiceMode && user!=null && role().equals("DELIVERY_AGENT"))) {
      navButton(nav, "Deliveries", this::home);
      if(user!=null)navButton(nav,"Orders",this::activeOrders);
      navButton(nav, "Account", this::account);
    } else if (!practiceMode && user!=null && "CUSTOMER".equals(role()) && !BuildConfig.TEST_PAYMENTS_ONLY) {
      navButton(nav,"Home",()->chooseHomeType("all"));
      navButton(nav,"Daily",()->chooseHomeType("once"));
      navButton(nav,"Weekly",()->chooseHomeType("subscription"));
      navButton(nav,"Paustik Pay",()->walletHistory(""));
      navButton(nav,"ASAP",this::asapMealDelivery);
    } else {
      navButton(nav, "Home", this::home);
      navButton(nav, "Orders", practiceMode||user==null?this::orders:this::activeOrders);
      if(user==null||role().equals("CUSTOMER")||practiceMode)navButton(nav, "Paustik Pantry", this::products);
      navButton(nav, "Account", this::account);
      if (user == null || role().equals("CUSTOMER")) navButton(nav, "SCOFOO", this::scoofoo);
    }
    LinearLayout.LayoutParams bar = new LinearLayout.LayoutParams(-1, -2);
    bar.setMargins(dp(8), dp(5), dp(8), dp(9));
    if (user != null || practiceMode) root.addView(nav, bar);
    setContentView(root);
  }

  private void chooseHomeType(String type) {
    homeType=type;homePeriod="ALL";homeDelivery=0;homeLimit=12;
    if(workspace!=null&&"home".equals(screen))renderMenuHome(workspace);else home();
  }

  private void navButton(LinearLayout nav, String title, Runnable action) {
    Button b = new Button(this);
    b.setText(t(title));
    b.setTag("nav:" + title);
    boolean selected = title.equals(screen) || (title.equals("Home") && screen.equals("home"));
    if("home".equals(screen)&&user!=null&&"CUSTOMER".equals(role())&&!practiceMode&&!BuildConfig.TEST_PAYMENTS_ONLY)
      selected=title.equals("Home")&&"all".equals(homeType)||title.equals("Daily")&&"once".equals(homeType)||title.equals("Weekly")&&"subscription".equals(homeType);
    if("ASAP".equals(title)){selected="ASAP Delivery".equals(screen);b.setContentDescription(t("ASAP Delivery"));}
    b.setSelected(selected);
    b.setTextColor(selected ? RED : GREEN);
    b.setTextSize(13);
    b.setTypeface(font(true));
    String iconName =
        title.equals("Home")
            ? "home"
            : title.equals("Orders") ? "orders" : title.equals("Daily") ? "meal" : title.equals("Weekly") ? "calendar" : title.equals("Paustik Pay") ? "pay" : title.equals("Paustik Pantry") || title.equals("SCOFOO") ? "shop" : "account";
    int iconId = getResources().getIdentifier("nav_" + iconName, "drawable", getPackageName());
    if("ASAP".equals(title)){
      android.graphics.drawable.Drawable mark=getDrawable(R.drawable.asap_wordmark);if(mark!=null){mark.setBounds(0,0,dp(45),dp(19));b.setCompoundDrawables(null,mark,null,null);b.setCompoundDrawablePadding(dp(3));}
    } else if (iconId != 0) {
      android.graphics.drawable.Drawable icon = getDrawable(iconId).mutate();
      icon.setTint(selected ? RED : GREEN);
      b.setCompoundDrawablesWithIntrinsicBounds(null, icon, null, null);
      b.setCompoundDrawablePadding(dp(3));
    }
    b.setAllCaps(false);
    b.setBackground(shape(0x00000000));
    b.setPadding(dp(1), dp(5), dp(1), dp(5));
    b.setGravity(Gravity.CENTER);
    b.setMinHeight(dp(54));
    b.setOnClickListener(
        v -> {
          if (!busy && !paymentInProgress) action.run();
        });
    nav.addView(b, new LinearLayout.LayoutParams(0, -2, 1));
  }

  private TextView label(String text, int size, boolean bold) {
    TextView v = new TextView(this);
    v.setText(t(text));
    v.setTextColor(darkCustomerHome() ? (bold?0xffcce9d8:0xfff8eee4) : (bold ? GREEN : INK));
    v.setTextSize(size < 17 ? size + 1 : size);
    v.setPadding(0, dp(compactCustomerHome()?3:6), 0, dp(compactCustomerHome()?3:6));
    v.setTypeface(font(bold));
    body.addView(v);
    return v;
  }

  private void button(String text, Runnable press) {
    Button b = new Button(this);
    b.setText(t(text));
    b.setTag("action:" + text);
    b.setTextSize(15);
    b.setTypeface(font(true));
    b.setTextColor(-1);
    b.setAllCaps(false);
    b.setMinHeight(dp(48));
    boolean secondary = text.startsWith("Create") || text.startsWith("Cancel") || text.startsWith("Sign out") || text.startsWith("Delete");
    boolean link = secondary || text.equals("Try a practice order") || text.equals("Feature previews");
    b.setTextColor(darkCustomerHome() && link ? 0xffffdeda : secondary ? RED : link ? GREEN : 0xffffffff);
    b.setBackground(shape(link ? 0x00000000 : GREEN));
    if(text.equals("Order food")){b.setTextColor(INK); b.setBackground(shape(0xffffba42));}
    if(text.equals("Meal plans"))b.setBackground(shape(0xff00675f));
    b.setPadding(dp(12), dp(8), dp(12), dp(8));
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, -2);
    p.setMargins(0, dp(4), 0, dp(4));
    body.addView(b, p);
    b.setOnClickListener(
        v -> {
          if (!busy && !paymentInProgress) press.run();
        });
  }

  private EditText field(String text, String value, int input) {
    label(text, 13, true);
    EditText e = new EditText(this);
    e.setTextSize(16);
    e.setTypeface(font(false));
    e.setTag("field:" + text);
    e.setText(value);
    if (text.equals("Email address")) e.setHint("name@example.com");
    e.setInputType(input);
    e.setSingleLine(input != InputType.TYPE_CLASS_TEXT);
    e.setMinHeight(dp(48));
    e.setPadding(dp(12), dp(8), dp(12), dp(8));
    e.setBackground(shape(-1));
    e.setContentDescription(t(text));
    body.addView(e, new LinearLayout.LayoutParams(-1, -2));
    return e;
  }

  private Spinner choice(String title, String[] values) {
    label(title, 13, true);
    Spinner s = new Spinner(this);
    s.setTag("choice:" + title);
    ArrayAdapter<String> a =
        new ArrayAdapter<>(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            Arrays.stream(values).map(this::t).toArray(String[]::new));
    s.setAdapter(a);
    s.setMinimumHeight(dp(48));
    body.addView(s);
    return s;
  }

  private void divider() {
    View line = new View(this);
    line.setBackgroundColor(0xffdfd9ca);
    LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-1, dp(1));
    p.setMargins(0, dp(14), 0, dp(12));
    body.addView(line, p);
  }

  private void info(String s) {
    if (notice != null) { notice.setText(t(s)); if(compactCustomerHome())notice.setVisibility(s.isEmpty()?View.GONE:View.VISIBLE); }
  }

  private void error(Exception e) {
    info(e.getMessage() == null ? "Please retry." : e.getMessage());
  }

  private void request(Task task, Done done) {
    request(task, done, null);
  }

  private void request(Task task, Done done, Runnable failure) {
    if (busy) return;
    busy = true;
    info("Loading…");
    worker.execute(
        () -> {
          try {
            JSONObject r = task.run();
            runOnUiThread(
                () -> {
                  if (isFinishing() || isDestroyed()) return;
                  busy = false;
                  info("");
                  try {
                    done.run(r);
                  } catch (Exception e) {
                    error(e);
                  }
                });
          } catch (Exception e) {
            runOnUiThread(
                () -> {
                  if (isFinishing() || isDestroyed()) return;
                  busy = false;
                  if (failure != null) failure.run();
                  else error(e);
                });
          }
        });
  }

  private void home() {
    if (busy) return;
    if (user == null && !practiceMode) { earnRole=null; signIn(); return; }
    if (user != null && "PENDING".equals(user.optString("status"))) {
      page("Application under review");
      button("Switch role", this::roles);
      button("Account", this::account);
      return;
    }
    if (BuildConfig.RIDER_ONLY && !role().equals("DELIVERY_AGENT")) {
      page("Paustik ASAP Delivery sign-in");
      label("Use your existing Paustik delivery-agent account.", 17, false);
      if (user == null) button("Sign in", this::signIn);
      else button("Switch account", this::account);
      return;
    }
    if (!practiceMode && role().equals("MOTHER")) {
      mother();
      return;
    }
    if (!practiceMode && role().equals("DELIVERY_AGENT")) {
      courier();
      return;
    }
    if (!practiceMode && user != null && role().equals("CUSTOMER")) {
      page("Home");
      label(customerGreeting(), 22, true);
      button("Check delivery address", this::address);
      request(() -> {
        JSONObject d=api.get("/api/mobile/workspace?browse=1");
        try { d.put("homeProducts",api.get("/api/marketplace/products").optJSONArray("products")); }
        catch(Exception ignored) { d.put("pantryUnavailable", true); }
        return d;
      }, d -> {workspace=d; renderMenuHome(d);});
      return;
    }
    page("Home");
    addArtwork(body, R.drawable.odia_thali, 154);
    showAvailableCredit();
    long now = System.currentTimeMillis();
    if (!practiceMode && now >= 1797186600000L && now < 1797834600000L)
      button("Tasting week · 10 test kitchens ↗", () -> openPaustikPage("pilot/week"));
    label(user == null ? "A little home. In every meal." : "Your neighbourhood", 29, true);
    if (!practiceMode && user == null) {
      label("Find Mother Kitchens, choose your meals and follow your order.", 16, false);
      button("Sign in", () -> signIn());
      button("Create your account", () -> register());
      button("Try a practice order", this::startPracticeOrder);
    }
    if (user != null && !practiceMode) button("Earn with Paustik", this::roles);
    if (user != null || practiceMode) {
      EditText search = field("Search kitchens or meals", kitchenSearch, InputType.TYPE_CLASS_TEXT);
      if (!practiceMode) button("Delivery address", () -> address());
      button("Order food", () -> browseMealMode(search, false));
      button("Meal plans", () -> browseMealMode(search, true));
      if (!practiceMode) button("Paustik Pantry", this::products);
    }
    if (!practiceMode) {
      homeServices();
      button("Feature previews", this::featurePreviews);
    }
    if (practiceMode) button("Browse live kitchens", () -> {
      practiceMode = !practiceMode;
      kitchenSearch = "";
      subscriptionMode = false;
      home();
    });
    if (practiceMode) {
      try {
        showPracticeKitchens(false);
      } catch (Exception e) {
        error(e);
      }
      return;
    }
    if (user != null) {
      button("Test payments & refunds", () -> pilotHome());
      request(
          () -> api.get("/api/mobile/workspace"),
          d -> {
            workspace = d;
            label(d.optString("deliveryArea"), 14, false);
            label(subscriptionMode ? "Meal plans" : "Order food", 21, true);
            showKitchens(d.optJSONArray("kitchens"));
          });
    } else {
      EditText location = field("City", city, InputType.TYPE_CLASS_TEXT);
      button(
          "Find kitchens",
          () -> {
            city = location.getText().toString().trim();
            if (city.isEmpty()) {
              location.setError(t("Enter your city"));
              return;
            }
            request(
                () -> api.get("/api/mobile/kitchens?city=" + Uri.encode(city)),
                d -> showKitchens(d.optJSONArray("kitchens")));
          });
      label("Choose a city to browse live kitchens, or try a practice order offline.", 15, false);
    }
  }

  private void homeFilterRail(String[] labels, java.util.function.IntPredicate selected, java.util.function.IntConsumer select) {
    HorizontalScrollView scroll=new HorizontalScrollView(this);
    scroll.setHorizontalScrollBarEnabled(false);
    LinearLayout rail=new LinearLayout(this); rail.setOrientation(LinearLayout.HORIZONTAL);
    scroll.addView(rail,new android.widget.FrameLayout.LayoutParams(-2,-2));
    for(int i=0;i<labels.length;i++){
      final int n=i; Button chip=new Button(this); chip.setAllCaps(false); chip.setText(t(labels[i]));
      chip.setMinHeight(dp(44)); chip.setTextSize(14); chip.setPadding(dp(8),0,dp(8),0);
      String filter=labels[i];
      int accent=Arrays.asList("Breakfast","Lunch","Dinner","All meals").contains(filter)?0xff94601b:
          "Vegetarian".equals(filter)?0xff266242:"Non-vegetarian".equals(filter)?0xff974c2d:
          filter.contains("delivery")||filter.contains("Delivery")?0xff41627e:"More filters".equals(filter)?0xff76516f:RED;
      chip.setTextColor(selected.test(i)?Color.WHITE:(darkCustomerHome()?0xffffeee3:INK)); chip.setBackground(shape(selected.test(i)?accent:darkCustomerHome()?0xff443b3e:0xfffff4e8));
      chip.setSelected(selected.test(i)); chip.setOnClickListener(v->select.accept(n));
      LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,-2);lp.setMargins(dp(2),dp(1),dp(2),dp(1));rail.addView(chip,lp);
    }
    body.addView(scroll,new LinearLayout.LayoutParams(-1,-2));
  }

  private String customerGreeting(){
    Calendar clock=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
    int hour=clock.get(Calendar.HOUR_OF_DAY);
    String name=user==null?"":user.optString("name").trim().split("\\s+")[0];
    return name.isEmpty()?t("Your neighbourhood"):t(hour<12?"Good morning, {name}":hour<17?"Good afternoon, {name}":"Good evening, {name}").replace("{name}",name);
  }

  private LinearLayout homeCardRow() {
    LinearLayout row=new LinearLayout(this); row.setOrientation(LinearLayout.HORIZONTAL);row.setTag("home-card-row");
    body.addView(row,new LinearLayout.LayoutParams(-1,-2)); return row;
  }

  private LinearLayout homeCard(LinearLayout row) {
    LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);
    card.setPadding(dp(6),dp(6),dp(6),dp(6));
    card.setBackground(shape(darkCustomerHome()?0xff3c4140:0xfffffdf7));
    LinearLayout.LayoutParams cell=new LinearLayout.LayoutParams(0,-1,1);
    cell.setMargins(dp(3),dp(3),dp(3),dp(3));row.addView(card,cell);return card;
  }
  private TextView homeCardText(LinearLayout card,String text,int size,boolean bold) {
    TextView view=new TextView(this);view.setText(t(text));view.setTextSize(size);
    view.setTypeface(font(bold));view.setTextColor(darkCustomerHome()?0xfffff0e6:(bold?GREEN:INK));
    view.setPadding(dp(2),dp(3),dp(2),dp(3));card.addView(view);return view;
  }
  private void homeCardAction(LinearLayout card,String title,Runnable action) {
    card.addView(new View(this),new LinearLayout.LayoutParams(1,0,1));
    Button b=new Button(this);b.setAllCaps(false);b.setText(t(title));b.setTag("action:"+title);
    b.setTextSize(13);b.setTypeface(font(true));b.setTextColor(Color.WHITE);
    b.setBackground(shape(GREEN));b.setPadding(dp(4),dp(4),dp(4),dp(4));b.setMinHeight(dp(44));
    b.setOnClickListener(v->{if(!busy&&!paymentInProgress)action.run();});
    card.addView(b,new LinearLayout.LayoutParams(-1,-2));
  }
  private void fillHomeRow(LinearLayout row,int used,int columns) {
    if(row!=null)for(int i=used;i<columns;i++){LinearLayout.LayoutParams cell=new LinearLayout.LayoutParams(0,1,1);cell.setMargins(dp(3),dp(3),dp(3),dp(3));row.addView(new View(this),cell);}
  }
  private void homeImageMenus(JSONObject data) {
    LinearLayout row=homeCardRow();row.setTag("home-image-menu");
    String[] titles={"Daily meals","Weekly plans","Paustik Pantry"},modes={"once","subscription","pantry"};
    int[] art={R.drawable.paustik_meal,R.drawable.odia_thali,R.drawable.paustik_homemade};
    for(int i=0;i<3;i++){
      final int n=i;LinearLayout tile=homeCard(row);tile.setBackground(shape(modes[i].equals(homeType)?(darkCustomerHome()?0xff62454d:0xfff4dce1):Color.TRANSPARENT));
      addArtwork(tile,art[i],64);
      TextView title=homeCardText(tile,titles[i],13,true);title.setGravity(Gravity.CENTER);
      tile.setTag("home-image:"+modes[i]);tile.setMinimumHeight(dp(44));tile.setFocusable(true);tile.setContentDescription(t(titles[i]));tile.setSelected(modes[i].equals(homeType));
      tile.setOnClickListener(v->{if(busy||paymentInProgress)return;homeType=modes[n].equals(homeType)?"all":modes[n];if("pantry".equals(homeType)){homePeriod="ALL";homeDelivery=0;}homeLimit=12;renderMenuHome(data);});
    }
  }

  private void renderMenuHome(JSONObject data) {
    page("Home");
    JSONArray kitchens=data.optJSONArray("kitchens");
    int nearby=0;
    for(int i=0;kitchens!=null&&i<kitchens.length();i++){JSONObject k=kitchens.optJSONObject(i);if(k!=null&&k.optBoolean("canDeliver",false))nearby++;}
    nativeHomeHero(nearby);
    String[] types={"All","Daily meals","Weekly plans","Paustik Pantry","All meals","Breakfast","Lunch","Dinner"}, ids={"all","once","subscription","pantry"}, periods={"ALL","BREAKFAST","LUNCH","DINNER"};
    homeFilterRail("pantry".equals(homeType)?Arrays.copyOf(types,4):types,i->i<4?ids[i].equals(homeType):periods[i-4].equals(homePeriod),i->{
      if(i<4){homeType=ids[i];if("pantry".equals(homeType)){homePeriod="ALL";homeDelivery=0;}}else homePeriod=periods[i-4];homeLimit=12;renderMenuHome(data);});
    String[] preferences={"More filters","Any diet","Vegetarian","Non-vegetarian","Any delivery","Delivery available","Delivery unavailable"};
    homeFilterRail("pantry".equals(homeType)?Arrays.copyOf(preferences,4):preferences,i->i>0&&(i<4?homeDiet==i-1:homeDelivery==i-4),i->{
      if(i==0){new AlertDialog.Builder(this).setTitle(t("More filters")).setItems(new String[]{t("Clear filters"),t("Close")},(dialog,which)->{if(which==0){homeType="all";homePeriod="ALL";homeDiet=0;homeDelivery=0;kitchenSearch="";homeLimit=12;renderMenuHome(data);}}).show();return;}
      if(i<4)homeDiet=i-1;else homeDelivery=i-4;homeLimit=12;renderMenuHome(data);});
    if(!kitchenSearch.isEmpty())label(t("Search")+": "+kitchenSearch,13,false);
    String query=kitchenSearch.toLowerCase(Locale.ROOT);
    List<Runnable> explore=new ArrayList<>(),todayMeals=new ArrayList<>(),weekly=new ArrayList<>();
    Set<String> seen=new HashSet<>();
    SimpleDateFormat dayFormat=new SimpleDateFormat("yyyy-MM-dd",Locale.US);dayFormat.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
    String today=dayFormat.format(new Date());
    if(!"pantry".equals(homeType)){
      for(int pass=0;pass<2;pass++) for(int i=0;kitchens!=null&&i<kitchens.length();i++){
        JSONObject k=kitchens.optJSONObject(i);if(k==null||k.optBoolean("canDeliver",false)!=(pass==0)||(homeDelivery==1&&pass==1)||(homeDelivery==2&&pass==0))continue;
        JSONArray meals=k.optJSONArray("meals");
        for(int j=0;meals!=null&&j<meals.length();j++){
          JSONObject m=meals.optJSONObject(j);if(m==null||m.optInt("servings")<1)continue;
          boolean daily=m.optBoolean("oneTimeOnly"),nonveg="NON_VEGETARIAN".equals(m.optString("category"));
          int days=OrderChoices.availablePlanDays(meals,m.optString("mealPeriod","LUNCH"),1).size();
          if(("once".equals(homeType)&&!daily)||("subscription".equals(homeType)&&(daily||days<3))||(homeDiet==1&&nonveg)||(homeDiet==2&&!nonveg)||(!"ALL".equals(homePeriod)&&!homePeriod.equals(m.optString("mealPeriod","LUNCH"))))continue;
          if(!(k.optString("name")+" "+m.optString("name")).toLowerCase(Locale.ROOT).contains(query))continue;
          boolean isToday=daily&&today.equals(m.optString("serviceDate"));
          if(!seen.add(k.optString("id")+"|"+m.optString("name")+"|"+m.optString("mealPeriod")+"|"+daily+"|"+isToday))continue;
          final boolean outside=pass==1;
          Runnable card=()->renderHomeMealCard(k,m,days,outside);
          if(isToday)todayMeals.add(card);else if(!daily&&days>=3)weekly.add(card);else explore.add(card);
        }
      }
      if("subscription".equals(homeType))homeCardRail("Weekly meal plans",weekly,"No weekly plans match these filters",0x55e8f0e3);
      else {
        boolean todayFirst=explore.isEmpty()&&!todayMeals.isEmpty();
        boolean weeklyFirst=explore.isEmpty()&&todayMeals.isEmpty()&&!weekly.isEmpty();
        homeCardRail("Explore meals",todayFirst?todayMeals:weeklyFirst?weekly:explore,"No meals match these filters",0x00000000);
        if(todayFirst){label("Order a meal for today",20,true);button("Order a meal",()->scrollToHomeShelf("Explore meals"));}
        else homeCardRail("Order a meal for today",todayMeals,"No meals available today",0x33ffe8cd);
        if("all".equals(homeType)){if(weeklyFirst){label("Weekly meal plans",20,true);button("Choose plan",()->scrollToHomeShelf("Explore meals"));}else homeCardRail("Weekly meal plans",weekly,"No weekly plans match these filters",0x55e8f0e3);}
      }
      if(explore.size()>homeLimit||todayMeals.size()>homeLimit||weekly.size()>homeLimit)button("View more",()->{homeLimit+=12;renderMenuHome(data);});
    }
    homeImageMenus(data);
    if(("all".equals(homeType)||"pantry".equals(homeType))&&homeDelivery==0&&"ALL".equals(homePeriod)){
      JSONArray products=data.optJSONArray("homeProducts");List<Runnable> previews=new ArrayList<>();
      for(int i=0;products!=null&&i<products.length();i++){
        JSONObject p=products.optJSONObject(i);if(p==null)continue;
        if(!(p.optString("name")+" "+p.optString("kitchen")).toLowerCase(Locale.ROOT).contains(query))continue;
        boolean nonveg="NON_VEGETARIAN".equals(p.optString("diet"));
        if((homeDiet==1&&nonveg)||(homeDiet==2&&!nonveg))continue;
        previews.add(()->{productImage(body,p,100);homeCardText(body,p.optString("name")+" · "+money(p.optDouble("price")),15,true);
          if(!p.optBoolean("serviceable",false)||!p.optBoolean("deliveryAvailable",false))homeCardText(body,"Delivery unavailable",13,true);
          homeCardAction(body,"View details",()->productDetails(p));});
      }
      homeCardRail("Paustik Pantry",previews,data.optBoolean("pantryUnavailable")?"Marketplace could not load.":"No products match your filters.",0x55f4e8d7);
      button("Paustik Pantry",this::products);
    }
    button("Orders",this::activeOrders);
    showAvailableCredit();
    if(!BuildConfig.STORE_DISTRIBUTION)button("View coupons & vouchers",()->openPaustikPage("customer/dashboard"));
    nativeEarnCard();
    label("Kitchens near you",18,true);
    label(nearby>0?t("{count} kitchens available").replace("{count}",String.valueOf(nearby)):t(data.optBoolean("hasDeliveryPin")?"Delivery unavailable":"Check postcode & location"),15,true);
    label(data.optString("deliveryArea"),13,false);
    button("Check delivery address",this::address);homeServices();
    button("Feature previews",this::featurePreviews);
    if(BuildConfig.TEST_PAYMENTS_ONLY)button("Test payments & refunds",this::pilotHome);
  }

  private void nativeEarnCard() {
    LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.HORIZONTAL);
    card.setGravity(Gravity.CENTER_VERTICAL);card.setPadding(dp(14),dp(12),dp(14),dp(12));
    GradientDrawable red=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{0xf0aa242d,0xe6881c2b});
    red.setCornerRadius(dp(16));red.setStroke(dp(1),0x5cffffff);card.setBackground(red);
    card.setMinimumHeight(dp(58));card.setFocusable(true);card.setClickable(true);
    card.setTag("action:Earn with Paustik");card.setContentDescription(t("Earn with Paustik")+". "+t("Cook at home or deliver nearby"));
    LinearLayout copy=new LinearLayout(this);copy.setOrientation(LinearLayout.VERTICAL);
    TextView title=new TextView(this);title.setText(t("Earn with Paustik"));title.setTextColor(Color.WHITE);title.setTextSize(17);title.setTypeface(font(true));copy.addView(title);
    TextView sub=new TextView(this);sub.setText(t("Cook at home or deliver nearby"));sub.setTextColor(0xffffeee5);sub.setTextSize(13);copy.addView(sub);
    card.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
    TextView arrow=new TextView(this);arrow.setText("→");arrow.setTextColor(Color.WHITE);arrow.setTextSize(22);arrow.setPadding(dp(8),0,0,0);card.addView(arrow);
    LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(-1,-2);params.setMargins(0,dp(8),0,dp(6));body.addView(card,params);
    card.setOnClickListener(v->{if(!busy&&!paymentInProgress)roles();});
  }

  private void nativeHomeHero(int nearby) {
    FrameLayout frame=new FrameLayout(this);frame.setBackground(shape(0xff4d282e));frame.setClipToOutline(true);
    ImageView photo=new ImageView(this);photo.setImageResource(R.drawable.odia_thali);photo.setScaleType(ImageView.ScaleType.CENTER_CROP);photo.setAlpha(.25f);photo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);frame.addView(photo,new FrameLayout.LayoutParams(-1,-1));
    LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);content.setPadding(dp(15),dp(15),dp(15),dp(8));frame.addView(content,new FrameLayout.LayoutParams(-1,-2));
    String[] titles={customerGreeting(),t("Order a meal for today"),t("Plan meals for your week"),t("ASAP Delivery")};
    String[] messages={t("Welcome to Paustik. Discover your favourite home-cooked meals from nearby Mother Kitchens.")+(nearby>0?"\n"+t("{count} kitchens available").replace("{count}",String.valueOf(nearby)):""),t("Choose a published meal, select servings and review the price and delivery time at checkout."),t("Choose 3, 5 or 7 available days with one Mother Kitchen and select your meals date by date."),t("Track your ASAP rider’s pickup and delivery status here.")};
    String[] actions={t("Explore meals"),t("Daily meals"),t("Weekly meal plans"),t("ASAP Delivery")};
    TextView title=new TextView(this);title.setTextSize(24);title.setTypeface(font(true));title.setTextColor(Color.WHITE);content.addView(title);
    TextView copy=new TextView(this);copy.setTextSize(16);copy.setTextColor(0xfffff4e5);copy.setPadding(0,dp(8),0,dp(8));copy.setLineSpacing(dp(2),1);content.addView(copy);
    Button action=new Button(this);action.setAllCaps(false);action.setMinHeight(dp(44));action.setTextSize(15);action.setBackground(shape(PAPER));action.setTextColor(INK);content.addView(action,new LinearLayout.LayoutParams(-2,-2));
    LinearLayout controls=new LinearLayout(this);controls.setGravity(Gravity.CENTER);content.addView(controls);
    int[] index={0}; TextView indicator=new TextView(this);indicator.setTextColor(Color.WHITE);indicator.setTextSize(14);
    Button previous=new Button(this),next=new Button(this);
    Runnable render=()->{int i=index[0];title.setText(titles[i]);copy.setText(messages[i]);action.setText(actions[i]);indicator.setText((i+1)+" / "+titles.length);previous.setEnabled(i>0);next.setEnabled(i<titles.length-1);};
    for(Button b:new Button[]{previous,next}){b.setTextColor(Color.WHITE);b.setTextSize(24);b.setBackground(shape(Color.TRANSPARENT));b.setPadding(0,0,0,0);}
    previous.setText("‹");previous.setContentDescription(t("Previous items"));previous.setOnClickListener(v->{if(index[0]>0){index[0]--;render.run();}});
    next.setText("›");next.setContentDescription(t("Next items"));next.setOnClickListener(v->{if(index[0]<titles.length-1){index[0]++;render.run();}});
    controls.addView(previous,new LinearLayout.LayoutParams(dp(44),dp(44)));controls.addView(indicator);controls.addView(next,new LinearLayout.LayoutParams(dp(44),dp(44)));
    action.setOnClickListener(v->{if(index[0]==3)asapMealDelivery();else {int i=index[0];chooseHomeType(i==1?"once":i==2?"subscription":"all");scrollToHomeShelf(i==2?"Weekly meal plans":"Explore meals");}});
    render.run();body.addView(frame,new LinearLayout.LayoutParams(-1,-2));
  }

  private void renderHomeMealCard(JSONObject k,JSONObject m,int days,boolean outside) {
    boolean daily=m.optBoolean("oneTimeOnly");
    foodImage(body,m,outside,100);
    homeCardText(body,m.optString("name")+" · "+money(m.optDouble("price")),15,true);
    homeCardText(body,k.optString("name")+" · "+t(daily?"Daily meals":days>=3?"Weekly meal plans":"Menu"),13,false);
    if(!daily&&days>=3)homeCardText(body,(days>=7?"3 / 5 / 7":days>=5?"3 / 5":"3")+" "+t("days"),13,true);
    homeCardText(body,m.optString("serviceDate")+" · "+t("Illustrative photo"),12,false);
    if(outside)homeCardText(body,"Delivery unavailable",13,true);
    homeCardAction(body,daily?"View details":days>=3?"View subscription menu":"View menu",()->{if(daily)meal(k,m,false,homeDiet,"");else menu(k,homeDiet,true,"");});
  }

  private void scrollToHomeShelf(String title){
    View target=body.findViewWithTag("home:shelf:"+title);if(target==null)return;
    target.post(()->{ViewParent parent=target.getParent();while(parent!=null&&!(parent instanceof ScrollView))parent=parent.getParent();if(parent instanceof ScrollView){ScrollView scroll=(ScrollView)parent;Rect rect=new Rect();target.getDrawingRect(rect);scroll.offsetDescendantRectToMyCoords(target,rect);scroll.smoothScrollTo(0,rect.top);}});
  }

  private void homeCardRail(String title,List<Runnable> cards,String empty,int tint) {
    LinearLayout section=body;
    LinearLayout heading=new LinearLayout(this);heading.setTag("home:shelf:"+title);heading.setGravity(Gravity.CENTER_VERTICAL);heading.setPadding(dp(5),dp(3),dp(2),dp(3));heading.setBackground(shape(tint));
    TextView name=new TextView(this);name.setText(t(title));name.setTextSize(20);name.setTextColor(darkCustomerHome()?0xffcce9d8:GREEN);name.setTypeface(font(true));
    heading.addView(name,new LinearLayout.LayoutParams(0,-2,1));
    HorizontalScrollView scroll=new HorizontalScrollView(this);scroll.setHorizontalScrollBarEnabled(false);scroll.setClipToPadding(false);
    LinearLayout rail=new LinearLayout(this);rail.setOrientation(LinearLayout.HORIZONTAL);rail.setTag("home-card-row");scroll.addView(rail,new FrameLayout.LayoutParams(-2,-2));
    int cardWidth=Math.max(dp(132),Math.min(dp(220),(getResources().getDisplayMetrics().widthPixels-dp(48))/2));
    if(cards.size()>1){for(int direction:new int[]{-1,1}){
      Button arrow=new Button(this);arrow.setText(direction<0?"‹":"›");arrow.setContentDescription(t(direction<0?"Previous items":"Next items")+" · "+t(title));arrow.setTextSize(24);arrow.setTextColor(GREEN);arrow.setBackground(shape(Color.TRANSPARENT));arrow.setPadding(0,0,0,0);
      arrow.setOnClickListener(v->scroll.scrollBy(direction*(cardWidth+dp(8)),0));heading.addView(arrow,new LinearLayout.LayoutParams(dp(44),dp(44)));
    }}
    section.addView(heading,new LinearLayout.LayoutParams(-1,-2));
    if(cards.isEmpty()){label(empty,15,false);return;}
    for(int i=0;i<cards.size()&&i<homeLimit;i++){
      LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setPadding(dp(7),dp(7),dp(7),dp(7));card.setBackground(shape(darkCustomerHome()?0xff3c4140:0xfffffdf7));
      LinearLayout.LayoutParams params=new LinearLayout.LayoutParams(cardWidth,-1);params.setMargins(0,dp(4),dp(8),dp(4));rail.addView(card,params);
      body=card;try{cards.get(i).run();}finally{body=section;}
    }
    section.addView(scroll,new LinearLayout.LayoutParams(-1,-2));
  }

  private void featurePreviews() {
    page("Feature previews");
    button("Meal subscriptions", () -> playFeaturePreview(t("Meal subscriptions"), "meal-plans"));
    button("One-time meals", () -> playFeaturePreview(t("One-time meals"), "order-a-meal"));
    button("Find kitchens", this::home);
    button("Homemade products", () -> playFeaturePreview(t("Homemade products"), "homemade-foods"));
    button("Local delivery", this::deliveryInformation);
    button("Orders & tracking", () -> playFeaturePreview(t("Orders & tracking"), "orders-and-tracking"));
    homeServices();
  }

  private void playFeaturePreview(String title, String slug) {
    String clipLanguage = "hi".equals(language) || "or".equals(language) ? language : "en";
    VideoView video = new VideoView(this);
    video.setContentDescription(title);
    FrameLayout frame = new FrameLayout(this);
    frame.setBackgroundColor(Color.BLACK);
    frame.setMinimumHeight(dp(210));
    frame.addView(video, new FrameLayout.LayoutParams(-1, dp(210), Gravity.CENTER));
    MediaController controls = new MediaController(this);
    video.setMediaController(controls);
    featurePreviewDialog = new AlertDialog.Builder(this)
        .setTitle(title)
        .setView(frame)
        .setPositiveButton(t("Close"), null)
        .create();
    featurePreviewDialog.setOnDismissListener(dialog -> {
      controls.hide();
      video.stopPlayback();
      featurePreviewDialog = null;
    });
    video.setOnErrorListener((player, error, detail) -> {
      if (featurePreviewDialog != null) featurePreviewDialog.dismiss();
      info("This video is unavailable right now. Try again later.");
      return true;
    });
    featurePreviewDialog.show();
    Uri clip = Uri.parse(BuildConfig.API_BASE_URL).buildUpon()
        .appendPath("media").appendPath("feature-previews")
        .appendPath(slug + "-" + clipLanguage + ".mp4").build();
    video.setVideoURI(clip);
    video.start();
  }


  private void asapMealDelivery() {
    page("ASAP Delivery");
    button("ASAP food and small items", () -> openPaustikPage("asap"));
    if (role().equals("MOTHER")) {
      label("Mark a paid, packed meal Ready for Pickup. Eligible ASAP riders can then accept it.", 17, false);
      button("Open incoming orders", this::mother);
    } else {
      label("Order meals in Paustik. ASAP riders handle pickup and drop-off.", 17, false);
      if (user != null && role().equals("CUSTOMER")) button("Track meal orders", this::orders);
      button("Browse meals", this::home);
    }
  }

  private void deliveryInformation() {
    page("How local delivery works");
    label("Delivery within 25 km of a kitchen", 16, true);
    addArtwork(body, R.drawable.paustik_delivery, 128);
    label("Made nearby. Delivered locally.", 24, true);
    label("Choose a delivery time that fits your day", 20, true);
    label("Compare nearby kitchens and choose from their listed delivery times. A kitchen may offer 12:30 or 13:30; other kitchens may offer different times. Options depend on the kitchen, date and available portions. Confirm the delivery estimate at checkout.", 17, false);
    label("Choose what’s available", 20, true);
    label("See today’s portions, preparation time and delivery estimate before ordering. Ready food can be ordered while stock lasts; a subscription is optional.", 17, false);
    label("Prepared and packed with care", 20, true);
    label("The Mother Kitchen prepares your order and marks it ready for pickup. Preparation and handover photos appear in the order timeline when uploaded.", 17, false);
    label("Picked up by an available local partner", 20, true);
    label("Approved delivery partners go online, review eligible ready orders in their area, accept a pickup and bring it to the customer. Follow pickup and delivery in your account.", 17, false);
    label("Know who is cooking: explore the Mother Kitchen’s profile, menu and available details. Use order support for questions about your meal or delivery.", 17, false);
    button("Home", () -> home());
    if (user == null) button("Sign in", () -> signIn());
  }

  private void addArtwork(LinearLayout parent, int drawable, int heightDp) {
    ImageView artwork = new ImageView(this);
    artwork.setImageResource(drawable);
    artwork.setTag(drawable);
    artwork.setScaleType(ImageView.ScaleType.CENTER_CROP);
    artwork.setBackground(shape(PAPER));
    artwork.setClipToOutline(true);
    artwork.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
    LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(-1, dp(heightDp));
    size.setMargins(0, dp(4), 0, dp(8));
    parent.addView(artwork, size);
  }

  private void homeMenu() {
    if(user!=null&&"CUSTOMER".equals(role())&&!practiceMode){
      String[] actions={t("Orders"),t("Paustik Pantry"),t("Account"),t("Delivery address"),t("School tiffins"),t("How local delivery works"),t("Earn with Paustik"),t("Help"),t("Try a practice order")};
      new AlertDialog.Builder(this).setTitle(t("Menu")).setItems(actions,(dialog,i)->{switch(i){
        case 0:activeOrders();break;case 1:products();break;case 2:account();break;case 3:address();break;case 4:scoofoo();break;case 5:deliveryInformation();break;case 6:roles();break;case 7:accountHelp();break;case 8:startPracticeOrder();break;
      }}).show();return;
    }
    String[] options = {t("Browse meals"), t("School tiffins"), t("How local delivery works"),
        t("Open kitchen guide"), t("Join as a Mother Kitchen"), t("Open delivery guide"),
        t("Join as a delivery partner"), t("Try a practice order")};
    new AlertDialog.Builder(this).setTitle(t("Menu")).setItems(options, (dialog, index) -> {
      switch (index) {
        case 0: home(); break;
        case 1: scoofoo(); break;
        case 2: deliveryInformation(); break;
        case 3: openPaustikPage("mother-guide"); break;
        case 4: roles(); break;
        case 5: openPaustikPage("delivery-guide"); break;
        case 6: roles(); break;
        case 7: startPracticeOrder(); break;
      }
    }).show();
  }

  private void startPracticeOrder() {
    practiceMode = true;
    kitchenSearch = "";
    subscriptionMode = false;
    home();
  }

  private void homeServices() {
    LinearLayout shortcuts = new LinearLayout(this);
    shortcuts.setOrientation(LinearLayout.HORIZONTAL);
    String[] labels = {t("ASAP Delivery"), "SCOFOO"};
    for (int i=0; i<labels.length; i++) {
      final boolean parcel = i==0;
      Button shortcut = new Button(this);
      shortcut.setAllCaps(false);
      shortcut.setText(labels[i]);
      shortcut.setTextColor(parcel ? 0xffbb431e : GREEN);
      shortcut.setBackground(shape(parcel ? 0xffffede4 : 0xffe1f3e9));
      shortcut.setTypeface(font(true));
      shortcut.setMinHeight(dp(52));
      shortcut.setOnClickListener(v -> { if (!busy && !paymentInProgress) { if (parcel) asapMealDelivery(); else scoofoo(); } });
      LinearLayout.LayoutParams cell = new LinearLayout.LayoutParams(0, -2, 1);
      cell.setMargins(dp(3),dp(6),dp(3),dp(6));
      shortcuts.addView(shortcut,cell);
    }
    body.addView(shortcuts);
    serviceLink(t("Start a Mother Kitchen"), R.drawable.paustik_kitchen,
        () -> openPaustikPage("mother-guide"));
  }

  private void serviceLink(String title, int artwork, Runnable action) {
    LinearLayout row = new LinearLayout(this);
    row.setGravity(Gravity.CENTER_VERTICAL);
    row.setPadding(dp(14), dp(10), dp(14), dp(10));
    row.setMinimumHeight(dp(54));
    GradientDrawable background = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,
        artwork == 0 ? new int[]{0xff8e1524, 0xebad2226} : new int[]{0xff114d39, 0xff246348});
    background.setCornerRadius(dp(16));
    row.setBackground(background);
    if (artwork != 0) {
      ImageView photo = new ImageView(this);
      photo.setImageResource(artwork);
      photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
      row.addView(photo, new LinearLayout.LayoutParams(dp(42), dp(42)));
    }
    TextView text = new TextView(this);
    text.setText(artwork == 0 ? "↗  " + title : title);
    text.setPadding(dp(8), 0, 0, 0);
    text.setTextSize(17);
    text.setTypeface(font(true));
    text.setTextColor(0xffffffff);
    row.addView(text, new LinearLayout.LayoutParams(0, -2, 1));
    row.setContentDescription(title);
    row.setFocusable(true);
    row.setOnClickListener(v -> action.run());
    LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
    params.setMargins(0, dp(8), 0, dp(4));
    body.addView(row, params);
  }

  private void browseMealMode(EditText search, boolean subscription) {
    kitchenSearch = search.getText().toString().trim();
    subscriptionMode = subscription;
    home();
  }

  private void openWebsite() {
    if (!BuildConfig.STORE_DISTRIBUTION) openPaustikPage("");
  }

  private void openPaustikPage(String path) {
    if (paymentInProgress) return;
    try {
      startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://paustik.in/" + path)));
    } catch (ActivityNotFoundException unavailable) {
      info("Open paustik.in in your browser.");
    }
  }

  private void scoofoo() {
    new AlertDialog.Builder(this)
        .setTitle("SCOFOO by Paustik")
        .setMessage(t("Home-packed tiffins, collected from you and handed to school reception before lunch."))
        .setNegativeButton(t("Close"), null)
        .setPositiveButton(t(BuildConfig.STORE_DISTRIBUTION ? "School tiffins" : "Install ScooFoo now"), (dialog, choice) -> {
          if (BuildConfig.STORE_DISTRIBUTION) { openPaustikPage("scoofoo"); return; }
          try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://paustik.in/scoofoo/install")));
          } catch (ActivityNotFoundException error) {
            info("Open paustik.in/scoofoo/install in your browser.");
          }
        }).show();
  }

  private void showKitchens(JSONArray rows) {
    if (rows == null || rows.length() == 0) {
      label(
          "No published meals here yet. Try the practice order or check another city.", 16, false);
      label("Check your delivery address, try another area or return when new menus are published.",14,false);
      button("Find kitchens", () -> home());
      if(user!=null)button("Check delivery address", () -> address());
      else button("Try a practice order", () -> {practiceMode=true;home();});
      return;
    }
    String query = kitchenSearch.toLowerCase(Locale.ROOT);
    int shown = 0;
    for (int i = 0; i < rows.length(); i++) {
      JSONObject k = rows.optJSONObject(i);
      if (k == null) continue;
      JSONArray meals = k.optJSONArray("meals");
      String kitchen = k.optString("name") + " " + k.optString("locality", k.optString("area")) + " " + k.optString("cuisine");
      boolean kitchenMatches = kitchen.toLowerCase(Locale.ROOT).contains(query);
      int count = 0;
      JSONObject cover=null;
      for (int j = 0; meals != null && j < meals.length(); j++) {
        JSONObject meal = meals.optJSONObject(j);
        if(meal==null || (!practiceMode && meal.has("oneTimeOnly") && subscriptionMode==meal.optBoolean("oneTimeOnly")))continue;
        if(!practiceMode&&subscriptionMode&&OrderChoices.availablePlanDays(meals,meal.optString("mealPeriod","LUNCH"),1).size()<3)continue;
        if (kitchenMatches || meal.optString("name").toLowerCase(Locale.ROOT).contains(query)) {count++;if(cover==null)cover=meal;}
      }
      if (count == 0 && (subscriptionMode || !query.isEmpty())) continue;
      shown++;
      LinearLayout feed = body;
      LinearLayout card = new LinearLayout(this);
      card.setOrientation(LinearLayout.VERTICAL);
      card.setBackground(shape(0xffffffff));
      card.setElevation(dp(2));
      card.setPadding(dp(12), dp(12), dp(12), dp(8));
      LinearLayout.LayoutParams row = new LinearLayout.LayoutParams(-1, -2);
      row.setMargins(dp(2), dp(9), dp(2), dp(9));
      feed.addView(card, row);
      body = card;
      if(cover!=null)foodImage(cover);
      label(k.optString("name"), 21, true);
      label(k.optString("locality", k.optString("area")) + " · " + k.optString("cuisine", city), 14, false);
      if (!practiceMode && count > 0) label("Illustrative photo", 12, false);
      if(cover!=null)label(cover.optString("name")+" · "+money(cover.optDouble("price")),15,true);
      boolean plan = subscriptionMode;
      button(plan ? "View subscription menu" : "View menu", () -> menu(k, 0, plan, kitchenMatches ? "" : query));
      body = feed;
    }
    if (shown == 0) label("No kitchens match these filters", 16, false);
  }

  private void showPracticeKitchens(boolean all) throws Exception {
    JSONArray kitchens = practice.kitchens(), visible = new JSONArray();
    for (int i = 0; i < Math.min(all || !kitchenSearch.isEmpty() ? kitchens.length() : 5, kitchens.length()); i++)
      visible.put(kitchens.get(i));
    showKitchens(visible);
    if (!all && kitchenSearch.isEmpty() && kitchens.length() > 5)
      button(
          "See all practice kitchens",
          () -> {
            page("Practice kitchens");
            try {
              showPracticeKitchens(true);
            } catch (Exception e) {
              error(e);
            }
          });
  }

  private JSONArray mealIllustrationRules;
  private String mealIllustrationAsset(JSONObject meal) {
    String title=java.text.Normalizer.normalize(meal.optString("name"),java.text.Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    String tier=meal.optString("tier","BASE"),category=meal.optString("category");
    boolean plant="VEGETARIAN".equals(category)||"VEGAN".equals(category);
    boolean meatName=java.util.regex.Pattern.compile("chicken|mutton|egg|fish|prawn|seafood|non[ -]?veg|चिकन|अंडा|ମାଛ|ଚିକେନ|ଅଣ୍ଡା").matcher(title).find();
    boolean meatTier=java.util.Arrays.asList("EGG","CHICKEN","DESI_CHICKEN","MUTTON","SEAFOOD").contains(tier);
    boolean veg=!meatName&&!meatTier&&!"NON_VEGETARIAN".equals(category)&&(plant||java.util.Arrays.asList("BASE","CHEESE","MUSHROOM").contains(tier)||java.util.regex.Pattern.compile("\\b(?:veg|vegetarian|vegan|paneer|cheese)\\b").matcher(title).find());
    try {
      if(mealIllustrationRules==null)mealIllustrationRules=new JSONArray(assetText("food/meal-illustrations.json"));
      for(int i=0;i<mealIllustrationRules.length();i++){
        JSONObject rule=mealIllustrationRules.getJSONObject(i);
        if(!java.util.regex.Pattern.compile(rule.getString("pattern"),java.util.regex.Pattern.CASE_INSENSITIVE|java.util.regex.Pattern.UNICODE_CASE).matcher(title).find())continue;
        if("chicken".equals(rule.optString("diet"))&&(plant||java.util.Arrays.asList("EGG","MUTTON","SEAFOOD").contains(tier)))continue;
        if("veg".equals(rule.optString("diet"))&&!veg)continue;
        return "food/"+rule.getString("file");
      }
    }catch(Exception ignored){}
    if(java.util.regex.Pattern.compile("\\bsattu\\b|सत्तू|ଛତୁଆ").matcher(title).find()&&!java.util.regex.Pattern.compile("drink|sharbat|sherbet|shake|शरबत|ଶରବତ").matcher(title).find())return "food/sattu.webp";
    if((plant&&meatTier)||"BASE".equals(tier)||"SEAFOOD".equals(tier))return "food/default.webp";
    String name=tier.toLowerCase(Locale.ROOT);
    if("cheese".equals(name))name="paneer";else if("desi_chicken".equals(name))name="desi-chicken";
    return "food/"+name+".jpg";
  }

  private void foodImage(JSONObject meal) { foodImage(meal,false); }
  private void foodImage(JSONObject meal,boolean unavailable) { foodImage(body,meal,unavailable,155); }
  private void foodImage(LinearLayout parent,JSONObject meal,boolean unavailable,int height) {
    try {
      InputStream in;
      try{in=getAssets().open(mealIllustrationAsset(meal));}catch(Exception missing){in=getAssets().open("food/default.webp");}
      ImageView view = new ImageView(this);
      view.setImageBitmap(BitmapFactory.decodeStream(in));
      in.close();
      view.setScaleType(ImageView.ScaleType.CENTER_CROP);
      view.setBackground(shape(-1));
      view.setClipToOutline(true);
      view.setContentDescription(meal.optString("name"));
      if(unavailable){ColorMatrix gray=new ColorMatrix();gray.setSaturation(0);view.setColorFilter(new ColorMatrixColorFilter(gray));}
      FrameLayout photo = new FrameLayout(this);
      photo.addView(view, new FrameLayout.LayoutParams(-1, -1));
      String period = meal.optString("mealPeriod");
      String caption = "BREAKFAST".equals(period) ? t("Breakfast")
          : "LUNCH".equals(period) ? t("Lunch") : "DINNER".equals(period) ? t("Dinner") : "";
      if (!caption.isEmpty()) {
        TextView badge = new TextView(this);
        badge.setText(caption);
        badge.setTag("meal-period:" + period);
        badge.setTextColor(Color.WHITE);
        badge.setTextSize(13);
        badge.setTypeface(font(true));
        badge.setPadding(dp(10), dp(5), dp(10), dp(5));
        GradientDrawable background = shape(0xff931a2a);
        background.setStroke(dp(1), 0xa8ffffff);
        badge.setBackground(background);
        FrameLayout.LayoutParams corner = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
        corner.setMargins(dp(8), dp(8), dp(8), 0);
        photo.addView(badge, corner);
      }
      parent.addView(photo, new LinearLayout.LayoutParams(-1, dp(height)));
    } catch (Exception ignored) {
    }
  }

  private void menu(JSONObject k) { menu(k, 0, false, ""); }

  private void menu(JSONObject k, int preference, boolean plan, String query) {
    if(plan && !practiceMode && k.optBoolean("canDeliver",false)){ subscriptionDates(k); return; }
    page(plan ? "Meal plans" : "Order food");
    label(k.optString("name"), 26, true);
    label(k.optString("cuisine"), 15, false);
    Spinner filter = choice("Meal preference", new String[] {t("All meals"), t("Vegetarian"), t("Non-vegetarian")});
    filter.setSelection(preference);
    filter.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
      public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long id) {
        if (position != preference) menu(k, position, plan, query);
      }
      public void onNothingSelected(android.widget.AdapterView<?> parent) {}
    });
    if(!practiceMode&&!k.optBoolean("canDeliver",true)){label("Delivery is not confirmed yet. Check again or choose another menu time or kitchen.",15,false);button("Check delivery address",()->address());button("Find kitchens",()->home());}
    JSONArray meals = k.optJSONArray("meals");
    int visibleMeals = 0;
    for (int i = 0; meals != null && i < meals.length(); i++) {
      JSONObject m = meals.optJSONObject(i);
      if (m == null || (!practiceMode && !plan && m.has("oneTimeOnly") && !m.optBoolean("oneTimeOnly")) || (plan && m.optBoolean("oneTimeOnly"))
          || !m.optString("name").toLowerCase(Locale.ROOT).contains(query)) continue;
      boolean nonveg = m.optString("category").equals("NON_VEGETARIAN");
      if ((preference == 1 && nonveg) || (preference == 2 && !nonveg)) continue;
      visibleMeals++;
      divider();
      foodImage(m,!practiceMode&&!k.optBoolean("canDeliver",false));
      label(m.optString("name"), 21, true);
      label(money(m.optDouble("price")), 20, true);
      label("Price per serving · Delivery shown at checkout",13,false);
      label(m.optString("serviceDate") + " · " + m.optString("deliveryTime") + " · "
          + m.optInt("servings") + " " + t("servings"), 13, false);
      label(nonveg ? "Non-vegetarian" : "Vegetarian", 14, true);
      if (m.optBoolean("oneTimeOnly")) label("One-time special", 14, false);
      button("View details", () -> meal(k, m, plan, preference, query));
      if (m.optInt("servings") < 1 || (!practiceMode && !k.optBoolean("canDeliver", false))) label(m.optInt("servings")<1?"Sold out":"Delivery is not confirmed yet. Check again or choose another menu time or kitchen.",16,true);
    }
    if (visibleMeals == 0) {
      label(meals==null||meals.length()==0?"No published meals yet":"No meals match this preference.", 16, false);
      label("Check another kitchen or return later for a newly published menu.",14,false);
      button("Find kitchens", () -> home());
      if(meals!=null&&meals.length()>0)button("Clear filters", () -> menu(k, 0, plan, ""));
    }
  }

  private String mealDetailValue(JSONObject meal,String key,String fallback) {
    JSONArray values=meal.optJSONArray(key);
    if(values!=null)return values.length()>0?join(values):t(fallback);
    String text=meal.optString(key,"").trim();return text.isEmpty()?t(fallback):text;
  }
  private void mealDetails(JSONObject meal) {
    String ingredients=mealDetailValue(meal,"ingredients","Ingredients not provided by this kitchen.");
    String allergens=mealDetailValue(meal,"allergens","Allergen information not provided. This does not mean allergen-free.");
    new AlertDialog.Builder(this).setTitle(t("Ingredients & allergens")).setMessage(t("Ingredients")+"\n"+ingredients+"\n\n"+t("Allergens")+"\n"+allergens+"\n\n"+t("Portion size varies by kitchen. Ask about portions and food allergies before ordering.")).setPositiveButton(t("OK"),null).show();
  }

  private void meal(JSONObject k, JSONObject m, boolean plan, int preference, String query) {
    selectedKitchen = k;
    selectedMeal = m;
    page("Choose your meal");
    button("Back to menu", () -> menu(k, preference, plan, query));
    foodImage(m);
    label("Illustrative photo", 12, false);
    label(m.optString("name"), 24, true);
    label(money(m.optDouble("price")) + " · " + t("Price per serving · Delivery shown at checkout"), 16, true);
    String description = m.optString("description", "");
    if (!description.isEmpty()) label(description, 15, false);
    String components = join(m.optJSONArray("components"));
    if (!components.isEmpty()) label(components, 15, false);
    label(m.optString("serviceDate") + " · " + m.optString("deliveryTime") + " IST", 15, false);
    label(t("Allergens") + ": " + mealDetailValue(m, "allergens", "Not provided"), 14, true);
    button("Ingredients & allergens", () -> mealDetails(m));
    if (!practiceMode && user == null) {
      label("Sign in to order from a real kitchen.", 16, false);
      button("Sign in", () -> signIn());
      return;
    }
    if (!practiceMode && !k.optBoolean("canDeliver", false)) { button("Check delivery address", () -> address()); return; }
    int available = Math.min(8, m.optInt("servings"));
    if (available < 1) { label("Sold out", 16, true); return; }
    String[] portions = new String[available];
    for (int i = 0; i < available; i++) portions[i] = String.valueOf(i + 1);
    Spinner quantity = choice("Servings", portions);
    Spinner days = plan ? choice("Meal days", new String[] {"3", "4", "5", "6", "7"}) : null;
    label(t("First serving date") + ": " + m.optString("serviceDate"), 15, false);
    button(
        "Review order",
        () -> {
          int q = Integer.parseInt(quantity.getSelectedItem().toString()),
              n = days == null ? 1 : Integer.parseInt(days.getSelectedItem().toString());
          if (practiceMode) {
            new AlertDialog.Builder(this)
                .setTitle(t("Practice order"))
                .setMessage(
                    m.optString("name")
                        + "\n"
                        + q
                        + " × "
                        + n
                        + " "
                        + t("days")
                        + "\n"
                        + t("Illustrative total")
                        + ": "
                        + money(m.optDouble("price") * q * n)
                        + "\n\n"
                        + t("No payment or food delivery. Saved on this device only."))
                .setNegativeButton(t("Cancel"), null)
                .setPositiveButton(
                    t("Place practice order"),
                    (dialog, w) -> {
                      try {
                        practice.order(k, m, q, n, m.optString("serviceDate"));
                        orders();
                      } catch (Exception e) {
                        error(e);
                      }
                    })
                .show();
            return;
          }
          JSONArray ids = new JSONArray();
          if (n == 1) ids.put(m.optString("menuId"));
          else {
            JSONArray candidates = k.optJSONArray("meals");
            Set<String> chosenDays = new HashSet<>();
            for (int i = 0;
                candidates != null && i < candidates.length() && ids.length() < n;
                i++) {
              JSONObject a = candidates.optJSONObject(i);
              if (a != null
                  && !a.optBoolean("oneTimeOnly")
                  && a.optInt("servings") >= q
                  && a.optString("name").equals(m.optString("name"))
                  && a.optString("mealPeriod").equals(m.optString("mealPeriod"))
                  && !chosenDays.contains(a.optString("serviceDate"))
                  && a.optString("serviceDate").compareTo(m.optString("serviceDate")) >= 0) {
                ids.put(a.optString("menuId"));
                chosenDays.add(a.optString("serviceDate"));
              }
            }
            if (ids.length() != n) {
              info("This kitchen has too few published days for that plan.");
              return;
            }
          }
          request(
              () -> api.post("/api/checkout/quote", j("menuIds", ids, "quantity", q)),
              quote -> confirmMeal(ids, q, quote));
        });
  }


  private void subscriptionDates(JSONObject kitchen) {
    page("Meal plans");
    label(kitchen.optString("name"), 24, true);
    label("Choose a 3, 5 or 7-day plan, or select dates yourself.", 16, false);
    Spinner portions = choice("Servings per day", new String[]{"1","2","3","4","5","6"});
    Spinner period = choice("Subscription meal period", new String[]{t("Lunch"),t("Breakfast"),t("Light dinner")});
    Map<String,List<JSONObject>> byDate = new TreeMap<>();
    JSONArray menus = kitchen.optJSONArray("meals");
    for(int i=0;menus!=null && i<menus.length();i++){
      JSONObject meal=menus.optJSONObject(i);
      if(meal==null||meal.optBoolean("oneTimeOnly")||meal.optInt("servings")<1)continue;
      String day=meal.optString("serviceDate");
      if(!byDate.containsKey(day))byDate.put(day,new ArrayList<>());
      byDate.get(day).add(meal);
    }
    Set<String> dates = new HashSet<>();
    Map<String,JSONObject> choices = new TreeMap<>();
    label("7-day menu",18,true);
    if(!byDate.isEmpty()){
      SimpleDateFormat fmt=new SimpleDateFormat("yyyy-MM-dd",Locale.US);
      fmt.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
      try{
        Date start=fmt.parse(byDate.keySet().iterator().next());
        for(int offset=0;offset<7;offset++){
          String key=fmt.format(new Date(start.getTime()+offset*86400000L));
          if(!byDate.containsKey(key))byDate.put(key,new ArrayList<>());
        }
      }catch(ParseException ignored){ /* Keep the published dates. */ }
    }
    List<Runnable> refreshDays=new ArrayList<>();
    Map<String,CheckBox> dayChecks=new TreeMap<>();
    List<Button> presets=new ArrayList<>();
    int[] planLengths={3,5,7};
    LinearLayout presetRow=new LinearLayout(this);presetRow.setOrientation(LinearLayout.HORIZONTAL);body.addView(presetRow);
    for(int n:planLengths){Button preset=new Button(this);preset.setText(n+" "+t("days"));preset.setMinHeight(dp(48));preset.setTag("plan-preset:"+n);presetRow.addView(preset,new LinearLayout.LayoutParams(0,-2,1));presets.add(preset);preset.setOnClickListener(v->{
      String required=new String[]{"LUNCH","BREAKFAST","DINNER"}[period.getSelectedItemPosition()];int q=Integer.parseInt(portions.getSelectedItem().toString());
      SortedSet<String> available=OrderChoices.availablePlanDays(menus,required,q);if(available.size()<n)return;
      for(CheckBox check:dayChecks.values())check.setChecked(false);int added=0;for(String date:available){CheckBox check=dayChecks.get(date);if(check!=null&&check.isEnabled()){check.setChecked(true);if(++added==n)break;}}
    });}
    TextView progress=label("0 "+t("dates selected"),15,true);
    Runnable update=()->progress.setText(dates.size()+" "+t("dates selected")+" · "+choices.size()+" "+t("meals chosen"));
    if(byDate.isEmpty())label("No published meals yet",16,true);
    for(Map.Entry<String,List<JSONObject>> entry:byDate.entrySet()){
      String day=entry.getKey();
      CheckBox date=new CheckBox(this);date.setText(day);date.setMinHeight(dp(48));date.setTextColor(INK);date.setTag("subscription-date:"+day);body.addView(date);dayChecks.put(day,date);
      Button expand=new Button(this);expand.setText(t("Choose a meal")+" · "+day);expand.setVisibility(View.GONE);body.addView(expand);
      LinearLayout options=new LinearLayout(this);options.setOrientation(LinearLayout.VERTICAL);options.setVisibility(View.GONE);body.addView(options);
      RadioGroup radios=new RadioGroup(this);options.addView(radios);
      for(JSONObject meal:entry.getValue()){
        RadioButton radio=new RadioButton(this);radio.setId(View.generateViewId());radio.setText(meal.optString("name")+" · "+money(meal.optDouble("price"))+" · "+meal.optString("deliveryTime")+" IST");radio.setTextColor(INK);radio.setMinHeight(dp(48));radios.addView(radio);
        radio.setOnClickListener(v->{int q=Integer.parseInt(portions.getSelectedItem().toString());String required=new String[]{"LUNCH","BREAKFAST","DINNER"}[period.getSelectedItemPosition()];if(meal.optInt("servings")<q||!meal.optString("mealPeriod","LUNCH").equals(required)){radios.clearCheck();choices.remove(day);info("Choose an available meal for your servings and meal period.");}else{choices.put(day,meal);expand.setText(day+" · "+meal.optString("name"));}update.run();});
      }
      refreshDays.add(()->{
        String required=new String[]{"LUNCH","BREAKFAST","DINNER"}[period.getSelectedItemPosition()];
        int q=Integer.parseInt(portions.getSelectedItem().toString());
        StringBuilder title=new StringBuilder(day);
        boolean available=false,matched=false;
        for(int i=0;i<entry.getValue().size();i++){
          JSONObject item=entry.getValue().get(i);
          boolean visible=required.equals(item.optString("mealPeriod","LUNCH"));
          boolean valid=visible && item.optInt("servings")>=q;
          View row=radios.getChildAt(i);
          row.setVisibility(visible?View.VISIBLE:View.GONE);row.setEnabled(valid);
          if(visible){matched=true;title.append("\n").append(item.optString("name")).append(" · ").append(money(item.optDouble("price"))).append(" · ").append(item.optInt("servings")).append(" ").append(t("servings"));}
          available|=valid;
        }
        JSONObject picked=choices.get(day);
        if(!available || (picked!=null&&(!required.equals(picked.optString("mealPeriod","LUNCH"))||picked.optInt("servings")<q)))date.setChecked(false);
        if(!matched)title.append("\n").append(t("No menu published"));
        date.setText(title);date.setEnabled(available);
      });
      expand.setOnClickListener(v->options.setVisibility(options.getVisibility()==View.VISIBLE?View.GONE:View.VISIBLE));
      date.setOnCheckedChangeListener((v,checked)->{if(checked&&dates.size()>=7){date.setChecked(false);return;}if(checked){dates.add(day);expand.setVisibility(View.VISIBLE);}else{dates.remove(day);choices.remove(day);radios.clearCheck();expand.setText(t("Choose a meal")+" · "+day);expand.setVisibility(View.GONE);options.setVisibility(View.GONE);}update.run();});
    }
    AdapterView.OnItemSelectedListener filter=new AdapterView.OnItemSelectedListener(){
      public void onItemSelected(AdapterView<?> p,View v,int n,long id){for(Runnable refresh:refreshDays)refresh.run();String required=new String[]{"LUNCH","BREAKFAST","DINNER"}[period.getSelectedItemPosition()];int count=OrderChoices.availablePlanDays(menus,required,Integer.parseInt(portions.getSelectedItem().toString())).size();for(int i=0;i<presets.size();i++)presets.get(i).setEnabled(count>=planLengths[i]);}
      public void onNothingSelected(AdapterView<?> p){}
    };
    portions.setOnItemSelectedListener(filter);
    period.setOnItemSelectedListener(filter);
    filter.onItemSelected(period,null,period.getSelectedItemPosition(),0);
    button("Review selected meal days",()->{
      int q=Integer.parseInt(portions.getSelectedItem().toString());
      if(dates.size()<3||dates.size()>7||choices.size()!=dates.size()){info("Choose one meal for each selected date. A subscription needs 3–7 days.");return;}
      String required=new String[]{"LUNCH","BREAKFAST","DINNER"}[period.getSelectedItemPosition()];
      JSONArray ids=new JSONArray();
      for(JSONObject meal:choices.values()){if(meal.optInt("servings")<q||!meal.optString("mealPeriod","LUNCH").equals(required)){info("Choose an available meal for your servings and meal period.");return;}ids.put(meal.optString("menuId"));}
      selectedKitchen=kitchen;selectedMeal=choices.values().iterator().next();
      request(()->api.post("/api/checkout/quote",j("menuIds",ids,"quantity",q)),quote->confirmMeal(ids,q,quote));
    });
    button("Back to menu",()->menu(kitchen,0,false,""));
  }

  private void confirmMeal(JSONArray ids, int quantity, JSONObject quote) {
    page("Checkout");
    label(selectedMeal.optString("name"), 23, true);
    label(t("Food") + ": " + money(quote.optDouble("subtotal")), 17, false);
    label(t("Delivery") + ": " + money(quote.optDouble("deliveryFee")), 17, false);
    label("ASAP riders handle delivery. Track pickup and drop-off in your Paustik orders.", 15, false);
    label(t("Discount") + ": " + money(quote.optDouble("discount")), 17, false);
    label(t("Total") + ": " + money(quote.optDouble("total")), 22, true);
    creditChoice(quote, () -> request(
        () -> api.post("/api/checkout/quote", paymentChoice(j("menuIds", ids, "quantity", quantity), !quote.optBoolean("skipWallet"))),
        updated -> confirmMeal(ids, quantity, updated)));
    button("Place order", () -> request(
                () -> {
                  JSONObject data = j("quantity", quantity, "quoteId", quote.getString("quoteId"));
                  boolean single = ids.length() == 1;
                  if (single) data.put("menuId", ids.getString(0));
                  else data.put("menuIds", ids);
                  return api.post(single ? "/api/marketplace/orders" : "/api/customer/subscriptions",
                      paymentChoice(data, quote.optBoolean("skipWallet")));
                },
                d -> {
                  String id = d.optString("orderId");
                  if (id.isEmpty() && d.optJSONArray("orders") != null)
                    id = d.getJSONArray("orders").getJSONObject(0).getString("id");
                  final String payable = id;
                  page("Order placed");
                  label(d.optString("message"), 16, false);
                  if (ids.length() > 1)
                    label(
                        "Your plan has one order per meal day. Complete any payments from Orders.",
                        15,
                        false);
                  button("View orders", () -> orders());
                  if (ids.length() == 1 && d.optDouble("amountDue") > 0 && !payable.isEmpty())
                    button("Pay securely", () -> pay(payable));
                }));
  }

  private void accountForm(String title) {
    page(title);
    LinearLayout phone = new LinearLayout(this);
    phone.setOrientation(LinearLayout.VERTICAL);
    phone.setPadding(dp(16), dp(12), dp(16), dp(16));
    GradientDrawable shell = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
        new int[]{0xffffead4, PAPER, 0xffebf4e6});
    shell.setStroke(dp(2), GREEN);
    shell.setCornerRadius(dp(24));
    phone.setBackground(shell);
    body.addView(phone);
    body = phone;
    addArtwork(phone, R.drawable.paustik_delivery, 124);
    View hinge = new View(this);
    hinge.setBackgroundColor(0xffb8c6b9);
    phone.addView(hinge, new LinearLayout.LayoutParams(-1, dp(2)));
  }

  private void accountHelp() {
    EditText question = new EditText(this);
    question.setHint(t("Ask Paustik a question"));
    question.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(4000)});
    new AlertDialog.Builder(this)
        .setTitle(t("Chat with Paustik"))
        .setView(question)
        .setNegativeButton(t("Close"), null)
        .setPositiveButton(t("Send"), (dialog, which) -> {
          String message = question.getText().toString().trim();
          if (message.isEmpty()) return;
          JSONArray messages = new JSONArray().put(j("role", "user", "content", message));
          request(() -> api.post("/api/assistant", j("messages", messages, "language", language, "guidedOnly", true)),
              response -> new AlertDialog.Builder(this).setTitle(t("Chat with Paustik"))
                  .setMessage(response.getString("reply"))
                  .setPositiveButton(t("Close"), null)
                  .setNeutralButton(t("Ask another question"), (answer, action) -> accountHelp()).show());
        }).show();
  }

  private String earnRole;
  private android.widget.CheckBox offers;

  private void earnEntry() {
    offers = new android.widget.CheckBox(this);
    offers.setText(t("Email me Paustik offers"));
    offers.setTextColor(GREEN);
    offers.setChecked(true);
    body.addView(offers);
    if (earnRole == null) {
      label("Earn with Paustik", 17, true);
      button("Mother Kitchen", () -> { earnRole="MOTHER"; register(); });
      button("ASAP Delivery", () -> { earnRole="DELIVERY_AGENT"; register(); });
    } else {
      label(earnRole.equals("MOTHER") ? "Mother Kitchen" : "ASAP Delivery", 17, true);
      button("Back", () -> { earnRole=null; signIn(); });
    }
  }

  private void afterLogin() {
    if (earnRole != null && role().equals("CUSTOMER")) roles();
    else { earnRole=null; home(); }
  }

  private void roles() {
    if (user == null) { signIn(); return; }
    final String requested=earnRole;
    earnRole=null;
    page("Choose your role");
    request(() -> api.get("/api/account/workspaces"), data -> {
      if (!data.optBoolean("verified")) {
        info("Verify your email first");
        button("Account", this::account);
        return;
      }
      JSONArray list=data.getJSONArray("roles");
      for (String target : new String[]{"CUSTOMER","MOTHER","DELIVERY_AGENT"}) {
        String status="";
        for(int i=0;i<list.length();i++){
          JSONObject row=list.getJSONObject(i);
          if(target.equals(row.optString("role"))) status=row.optString("status");
        }
        boolean kitchen=target.equals("MOTHER"), rider=target.equals("DELIVERY_AGENT");
        boolean current=target.equals(role());
        if(status.isEmpty() && target.equals(requested)){ partnerForm(target,data); return; }
        int accent=kitchen?0xff95451b:rider?0xff493b89:GREEN;
        LinearLayout listBody=body;
        LinearLayout card=new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(18),dp(12),dp(18),dp(16));
        GradientDrawable glass=new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{0xfaffffff,kitchen?0xecffead9:rider?0xeceae7ff:0xecdaf6ed});
        glass.setCornerRadius(dp(23));
        glass.setStroke(dp(current?2:1),current?accent:0xdfffffff);
        card.setBackground(glass);
        card.setElevation(dp(3));
        LinearLayout.LayoutParams space=new LinearLayout.LayoutParams(-1,-2);
        space.setMargins(dp(4),dp(6),dp(4),dp(10));
        listBody.addView(card,space);
        body=card;
        String title=kitchen?"Mother Kitchen":rider?"ASAP Delivery":"Customer";
        label(title,21,true).setTextColor(accent);
        if(current) label("✓ "+t("Current role"),14,true).setTextColor(accent);
        if(status.equals("PENDING")) label("Application under review",14,true).setTextColor(accent);
        label(kitchen?"Set your menu and prices. Earn from completed meal orders after approval.":rider?
          "Check the fee before accepting. Earn for each completed delivery after approval.":"Browse meals, products and your orders.",15,false);
        if(current) button("Open",this::home);
        else if(status.isEmpty()) button("Apply",()->partnerForm(target,data));
        else if(status.equals("ACTIVE")||status.equals("PENDING"))
          button(status.equals("ACTIVE")?"Switch role":"View status",()->changeRole(j("action","switch","role",target)));
        else label("Unavailable",15,false);
        View action=card.getChildAt(card.getChildCount()-1);
        if(action instanceof Button){
          action.setContentDescription(((Button)action).getText()+" · "+t(title));
          action.setBackground(shape(accent));
          card.setOnClickListener(v->action.performClick());
          card.setFocusable(false);
          card.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
          card.setForeground(getDrawable(android.R.drawable.list_selector_background));
        }
        body=listBody;
      }
    });
  }

  private void changeRole(JSONObject payload) {
    request(()->api.post("/api/account/workspaces",payload), result->{
      workspace=null;
      selectedKitchen=null;
      selectedMeal=null;
      user=null;
      signedInHome();
    });
  }

  private void partnerForm(String target,JSONObject data) {
    boolean kitchen=target.equals("MOTHER"), rider=target.equals("DELIVERY_AGENT");
    page(kitchen?"Mother Kitchen":rider?"ASAP Delivery":"Customer");
    if(kitchen||rider) label(kitchen?"Set your menu and prices. Earn from completed meal orders after approval.":"Check the fee before accepting. Earn for each completed delivery after approval.",15,false);
    JSONObject defaults=data.optJSONObject("defaults");
    if(defaults==null) defaults=new JSONObject();
    int text=InputType.TYPE_CLASS_TEXT;
    EditText name=kitchen||rider?field(kitchen?"Kitchen name":"Delivery partner name",rider?data.optString("name"):"",text):null;
    String[] vehicles={"Bicycle","Scooter","Motorcycle","Car","Other"};
    Spinner vehicle=rider?choice("Vehicle type",vehicles):null;
    EditText cuisine=kitchen?field("Cooking specialties","",text):null;
    EditText capacity=kitchen?field("Meals you can prepare per day","",InputType.TYPE_CLASS_NUMBER):null;
    LunchSchedule schedule=kitchen?new LunchSchedule():null;
    LinearLayout first=body;
    LinearLayout address=new LinearLayout(this);
    address.setOrientation(LinearLayout.VERTICAL);
    first.addView(address);
    address.setVisibility(View.GONE);
    body=address;
    EditText phone=field("Phone number",defaults.optString("phone"),InputType.TYPE_CLASS_PHONE);
    EditText street=field("Street address",defaults.optString("addressLine1"),text);
    EditText area=field("Locality",defaults.optString("locality"),text);
    EditText cityField=field("City",defaults.optString("city"),text);
    EditText pin=field("PIN code",defaults.optString("pinCode"),InputType.TYPE_CLASS_NUMBER);
    button("Submit application",()->{
      if(kitchen&&!schedule.valid())return;
      JSONObject app=j("role",target,"phone",inputValue(phone),"addressLine1",inputValue(street),"locality",inputValue(area),"city",inputValue(cityField),"pinCode",inputValue(pin));
      try {
        if(kitchen) app.put("kitchenName",inputValue(name)).put("cuisine",inputValue(cuisine)).put("capacityPerDay",inputValue(capacity)).put("availableDays",schedule.dayList(false)).put("lunchWindow",schedule.window());
        if(rider) app.put("deliveryName",inputValue(name)).put("vehicleType",vehicles[vehicle.getSelectedItemPosition()]);
      } catch(Exception invalid){error(invalid);return;}
      if(inputValue(phone).length()<7||inputValue(street).length()<3||inputValue(area).length()<2||inputValue(cityField).length()<2||inputValue(pin).length()<4){info("Check your address and phone number.");return;}
      new AlertDialog.Builder(this).setTitle(t("Submit application")).setMessage((name==null?data.optString("name"):inputValue(name))+"\n"+inputValue(phone)+"\n"+inputValue(street)+", "+inputValue(area)+", "+inputValue(cityField)+" "+inputValue(pin)+(kitchen?"\n"+schedule.dayList(true)+"\n"+schedule.window():""))
        .setNegativeButton(t("Back"),null).setPositiveButton(t("Submit application"),(dialog,which)->changeRole(j("action","apply","application",app))).show();
    });
    body=first;
    button("Continue",()->{
      if(name!=null&&inputValue(name).length()<2){name.setError(t("Enter your name"));return;}
      if(kitchen&&(inputValue(cuisine).length()<2||!inputValue(capacity).matches("[1-9][0-9]{0,2}")||Integer.parseInt(inputValue(capacity))>300)){info("Check your kitchen details and daily capacity (1–300).");return;}
      if(kitchen&&!schedule.valid())return;
      address.setVisibility(View.VISIBLE);
      phone.requestFocus();
    });
    View next=body.getChildAt(body.getChildCount()-1);
    address.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{if(b>t)next.setVisibility(View.GONE);});
    button("Back",this::roles);
  }

  private final class LunchSchedule {
    final String[] days = {"Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"};
    final boolean[] selected = new boolean[7];
    final int[] times = {-1,-1};
    final Button dayButton;
    final Button[] timeButtons = new Button[2];

    String local(String en, String hi, String or) {
      return language.equals("hi") ? hi : language.equals("or") ? or : en;
    }

    LunchSchedule() {
      label(local("Available lunch days","दोपहर के भोजन के दिन","ମଧ୍ୟାହ୍ନ ଭୋଜନ ଦିନ"), 15, true);
      dayButton = action(local("Select days","दिन चुनें","ଦିନ ବାଛନ୍ତୁ") + " ▾", this::pickDays);
      label(local("Lunch service window","दोपहर के भोजन का समय","ମଧ୍ୟାହ୍ନ ଭୋଜନ ସମୟ"), 15, true);
      for (int i=0; i<2; i++) {
        int index = i;
        timeButtons[i] = action(title(i), () -> pickTime(index));
      }
    }

    Button action(String text, Runnable fn) {
      button(text, fn);
      return (Button) body.getChildAt(body.getChildCount()-1);
    }

    String title(int i) {
      return i==0 ? local("Start time","शुरू होने का समय","ଆରମ୍ଭ ସମୟ") : local("End time","समाप्ति का समय","ଶେଷ ସମୟ");
    }

    String dayList(boolean display) {
      List<String> names = new ArrayList<>();
      String[] labels = DateFormatSymbols.getInstance(new Locale(language,"IN")).getWeekdays();
      for (int i=0;i<7;i++) if (selected[i]) names.add(display ? labels[(i+1)%7+1] : days[i]);
      return android.text.TextUtils.join(", ", names);
    }

    void pickDays() {
      boolean[] draft = selected.clone();
      String[] labels = DateFormatSymbols.getInstance(new Locale(language,"IN")).getWeekdays();
      String[] choices = new String[7];
      for (int i=0;i<7;i++) choices[i] = labels[(i+1)%7+1];
      AlertDialog dialog = new AlertDialog.Builder(KitchenActivity.this)
        .setTitle(local("Select days","दिन चुनें","ଦିନ ବାଛନ୍ତୁ"))
        .setMultiChoiceItems(choices,draft,(d,i,on)->draft[i]=on)
        .setNeutralButton(local("Mon–Fri","सोम–शुक्र","ସୋମ–ଶୁକ୍ର"),null)
        .setNegativeButton(android.R.string.cancel,null)
        .setPositiveButton(android.R.string.ok,null).show();
      dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v->{
        for (int i=0;i<7;i++) dialog.getListView().setItemChecked(i,draft[i]=i<5);
      });
      dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
        if (dialog.getListView().getCheckedItemCount()==0) {
          Toast.makeText(KitchenActivity.this,local("Select at least one day","कम से कम एक दिन चुनें","ଅତି କମରେ ଗୋଟିଏ ଦିନ ବାଛନ୍ତୁ"),Toast.LENGTH_SHORT).show();
          return;
        }
        System.arraycopy(draft,0,selected,0,7);
        dayButton.setText(dayList(true)+" ▾");
        dialog.dismiss();
      });
    }

    String clock(int minutes) {
      int hour = minutes/60;
      return String.format(Locale.US,"%d:%02d %s",hour%12==0?12:hour%12,minutes%60,hour<12?"AM":"PM");
    }

    void pickTime(int i) {
      int initial = times[i]>=0 ? times[i] : (i==0 ? 690 : 840);
      TimePickerDialog picker = new TimePickerDialog(KitchenActivity.this,(v,h,m)->{
        times[i]=60*h+m;
        timeButtons[i].setText(title(i)+" · "+clock(times[i]));
      },initial/60,initial%60,false);
      picker.setTitle(title(i));
      picker.show();
    }

    String window() { return clock(times[0])+" to "+clock(times[1]); }

    boolean valid() {
      if (dayList(false).isEmpty() || times[0]<0 || times[1]<0) {
        info(local("Choose lunch days and both times.","दिन और दोनों समय चुनें।","ଦିନ ଓ ଦୁଇଟି ସମୟ ବାଛନ୍ତୁ।"));
        return false;
      }
      if (times[1]<=times[0]) {
        info(local("End time must be after start time.","समाप्ति का समय शुरू होने के बाद रखें।","ଶେଷ ସମୟ ଆରମ୍ଭ ସମୟ ପରେ ହେବା ଆବଶ୍ୟକ।"));
        return false;
      }
      return true;
    }
  }

  private String inputValue(EditText edit){return edit.getText().toString().trim();}

  private void addGoogleOption() {
    LinearLayout form = body;
    int position = form.getChildCount();
    worker.execute(() -> {
      try {
        boolean enabled = api.get("/api/auth/options").optBoolean("google");
        runOnUiThread(() -> {
          if (!enabled || body != form || isDestroyed() || isFinishing()) return;
          button("Continue with Google", this::googleSignIn);
          View google = form.getChildAt(form.getChildCount() - 1);
          form.removeView(google);
          form.addView(google, position);
        });
      } catch (Exception ignored) {
        // Password sign-in remains available when the provider check fails.
      }
    });
  }

  private void signIn() {
    if (user != null) { home(); return; }
    accountForm("Sign in");
    addGoogleOption();
    label("New here? Google creates your customer account. Already registered? Sign in with the same email.", 14, false);
    earnEntry();
    EditText email = field("Username or email", "", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
    EditText password =
        field("Password", "", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
    button(
        "Sign in",
        () ->
            request(
                () ->
                    api.post(
                        "/api/auth/login-password",
                        j(
                            "identifier",
                            email.getText().toString().trim(),
                            "password",
                            password.getText().toString())),
                d -> {
                  password.setText("");
                  practiceMode = false;
                  request(
                      () -> api.get("/api/auth/session"),
                      s -> {
                        user = s.getJSONObject("user");
                        afterLogin();
                      });
                }));
    button("Chat with Paustik", this::accountHelp);
    button("Email me a sign-in code", this::emailCodeSignIn);
    button("Create your account", () -> register());
    button("Forgot password?", () -> emailAction("Reset password", "/api/auth/forgot-password"));
    button(
        "Resend confirmation email",
        () -> emailAction("Resend confirmation email", "/api/auth/resend-verification"));
  }

  private void signedInHome() {
    practiceMode = false;
    request(() -> api.get("/api/auth/session"), s -> { user = s.getJSONObject("user"); afterLogin(); });
  }

  private void emailCodeSignIn() {
    page("Email sign-in code");
    info("Enter your existing Paustik account email. We will send a six-digit code, valid for ten minutes.");
    EditText email = field("Email address", "", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
    button("Email me a code", () -> request(() -> api.post("/api/auth/email-code/request", j("email", email.getText().toString().trim())), d -> {
      String requestedEmail = email.getText().toString().trim();
      page("Check your email");
      info(d.optString("message", "Check your email for a sign-in code."));
      EditText code = field("Six-digit email code", "", InputType.TYPE_CLASS_NUMBER);
      code.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(6)});
      button("Sign in with code", () -> request(() -> api.post("/api/auth/email-code/verify", j("email", requestedEmail, "code", code.getText().toString().trim())), result -> { code.setText(""); signedInHome(); }));
      button("Change email or request a new code", () -> emailCodeSignIn());
    }));
    button("Use email and password", () -> signIn());
  }

  private void googleSignIn() {
    final boolean receiveOffers = offers != null && offers.isChecked();
    request(() -> api.post("/api/auth/google/challenge", j()), challenge -> {
      com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption option =
          new com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption.Builder(challenge.getString("clientId")).setNonce(challenge.getString("nonce")).build();
      androidx.credentials.GetCredentialRequest credentials = new androidx.credentials.GetCredentialRequest.Builder().addCredentialOption(option).build();
      androidx.credentials.CredentialManager.create(this).getCredentialAsync(this, credentials, new CancellationSignal(), command -> runOnUiThread(command),
          new androidx.credentials.CredentialManagerCallback<androidx.credentials.GetCredentialResponse, androidx.credentials.exceptions.GetCredentialException>() {
            @Override public void onResult(androidx.credentials.GetCredentialResponse result) {
              try {
                androidx.credentials.Credential credential = result.getCredential();
                if (!(credential instanceof androidx.credentials.CustomCredential) || !credential.getType().equals(com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)) { info("Google sign-in could not be verified. Use email instead."); return; }
                String token = com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                request(() -> api.post("/api/auth/google/token", j("credential", token, "offerEmails", receiveOffers)), d -> signedInHome());
              } catch (Exception error) { info("Google sign-in could not be completed. Use email instead."); }
            }
            @Override public void onError(androidx.credentials.exceptions.GetCredentialException error) { if (error instanceof androidx.credentials.exceptions.GetCredentialCancellationException)
                info("Google sign-in cancelled. Tap Continue with Google to retry.");
              else if (error instanceof androidx.credentials.exceptions.NoCredentialException)
                info("Add a Google account on this device or use email.");
              else info("Google sign-in unavailable. Update Google Play services or use email."); }
          });
    });
  }

  private void emailAction(String title, String endpoint) {
    page(title);
    EditText email =
        field(
            "Email address",
            "",
            InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
    button(
        "Send email",
        () ->
            request(
                () -> api.post(endpoint, j("email", email.getText().toString().trim())),
                d -> info(d.optString("message", "Check your email."))));
  }

  private void register() {
    if (user != null) { home(); return; }
    accountForm("Create your account");
    addGoogleOption();
    label("New here? Google creates your customer account. Already registered? Sign in with the same email.", 14, false);
    earnEntry();
    EditText name = field("Your name", "", InputType.TYPE_CLASS_TEXT),
        email =
            field(
                "Email address",
                "",
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS),
        phone = field("Phone number", "", InputType.TYPE_CLASS_PHONE),
        password =
            field(
                "Password", "", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD),
        street = field("Delivery address", "", InputType.TYPE_CLASS_TEXT),
        locality = field("Locality", "", InputType.TYPE_CLASS_TEXT),
        town = field("City", city, InputType.TYPE_CLASS_TEXT),
        pin = field("PIN code", "", InputType.TYPE_CLASS_NUMBER);
    label("Use 8–72 characters, with uppercase, lowercase and a number.", 13, false);
    button(
        "Create customer account",
        () ->
            request(
                () ->
                    api.post(
                        "/api/auth/register",
                        j(
                            "role",
                            "CUSTOMER",
                            "offerEmails", offers.isChecked() ? "on" : "off",
                            "name",
                            name.getText().toString(),
                            "email",
                            email.getText().toString().trim(),
                            "phone",
                            phone.getText().toString(),
                            "password",
                            password.getText().toString(),
                            "addressLine1",
                            street.getText().toString(),
                            "locality",
                            locality.getText().toString(),
                            "city",
                            town.getText().toString(),
                            "pinCode",
                            pin.getText().toString())),
                d -> {
                  password.setText("");
                  page("Check your email");
                  label(d.optString("message"), 17, false);
                  button("Sign in", () -> signIn());
                }));
    button("Chat with Paustik", this::accountHelp);
    button("Privacy & support", () -> help());
  }

  private void showAvailableCredit() {
    if (practiceMode || !"CUSTOMER".equals(role()) || BuildConfig.TEST_PAYMENTS_ONLY) return;
    final JSONObject customer = user;
    final TextView line = label("Paustik Pay · —", 16, true);
    line.setMinHeight(dp(48));
    line.setGravity(Gravity.CENTER_VERTICAL);
    line.setFocusable(true);
    line.setOnClickListener(v -> walletHistory(""));
    worker.execute(() -> {
      try {
        JSONObject result = api.get("/api/customer/wallet?summary=1");
        JSONObject pilot=result.optJSONObject("pilot");
        boolean review=result.optBoolean("testHistory")&&(pilot==null||!pilot.optBoolean("enabled"));
        String amount = money(review?0:result.getDouble("balance"));
        runOnUiThread(() -> {
          if (line.isAttachedToWindow() && customer == user && !practiceMode && "CUSTOMER".equals(role()))
            line.setText("Paustik Pay · " + t("Available credit") + " " + amount + "  ›");
        });
      } catch (Exception unavailable) {
        // Keep the placeholder instead of displaying a fictitious zero.
      }
    });
  }

  private void walletHistory(String cursor) {
    if (practiceMode || !"CUSTOMER".equals(role()) || BuildConfig.TEST_PAYMENTS_ONLY) return;
    final JSONObject customer = user;
    request(() -> api.get("/api/customer/wallet" + (cursor.isEmpty() ? "" : "?before=" + Uri.encode(cursor))), data -> {
      if (customer != user || practiceMode || !"CUSTOMER".equals(role())) return;
      page("Paustik Pay");
      boolean review = data.optBoolean("testHistory") && !data.getJSONObject("pilot").optBoolean("enabled");
      label(t("Available credit") + ": " + money(review ? 0 : data.getDouble("balance")), 21, true);
      if (review) label("Credit under review", 16, false);
      label(t("On hold") + ": " + money(data.getDouble("held") + (review ? data.getDouble("balance") : 0)), 16, false);
      if (!cursor.isEmpty()) button("Latest transactions", () -> walletHistory(""));
      JSONArray entries = data.getJSONArray("entries");
      if (entries.length() == 0) label("No transactions yet", 16, false);
      for (int i = 0; i < entries.length(); i++) {
        JSONObject row = entries.getJSONObject(i);
        divider();
        label(("CREDIT".equals(row.getString("direction")) ? "+" : "−") + money(row.getDouble("amount"))
            + " · " + inboxTime(row.getString("createdAt")), 16, true);
        label(row.getString("description"), 15, false);
      }
      if (!data.isNull("next")) button("Older transactions", () -> walletHistory(data.optString("next")));
      button("Account", this::account);
    });
  }

  private void account() {
    page("Account");
    if (!BuildConfig.STORE_DISTRIBUTION) button("Explore our website", this::openWebsite);
    if (user == null) {
      button("Sign in", () -> signIn());
      button("Create your account", () -> register());
      button("Try a practice order", this::startPracticeOrder);
    } else {
      TextView identity = label("", 18, true);
      identity.setText(user.optString("name") + "\n" + user.optString("email") + "\n" + t(role()));
      identity.setTextColor(0xffffedc4);
      identity.setPadding(dp(20), dp(24), dp(20), dp(24));
      identity.setBackground(shape(0xff1d3431));
      showAvailableCredit();
      if (!role().equals("ADMIN")) button("Switch role", this::roles);
      if (role().equals("CUSTOMER")) button("Delivery address", () -> address());
      button(
          "Sign out",
          () ->
              request(
                  () -> api.post("/api/auth/logout", j()),
                  d -> {
                    api.clear();
                    clearPilotAttempt();paymentOrder="";paymentPilot=false;savePaymentContext();
                    user = null;
                    workspace = null;
                    practiceMode = false;
                    home();
                  }));
    }
    if (BuildConfig.RIDER_ONLY) return;
    button(
        practiceMode ? "Browse live kitchens" : "Try a practice order",
        () -> {
          practiceMode = !practiceMode;
          home();
        });
    button("Privacy & support", () -> help());
  }

  private void address() {
    request(
        () -> api.get("/api/mobile/workspace"),
        d -> {
          workspace = d;
          JSONObject a = d.optJSONObject("address");
          if (a == null) a = new JSONObject();
          page("Delivery address");
          EditText
              name =
                  field(
                      "Your name",
                      a.optString("recipientName", user.optString("name")),
                      InputType.TYPE_CLASS_TEXT),
              phone = field("Phone number", a.optString("phone"), InputType.TYPE_CLASS_PHONE),
              street =
                  field(
                      "Street and building",
                      a.optString("addressLine1"),
                      InputType.TYPE_CLASS_TEXT),
              locality = field("Locality", a.optString("locality"), InputType.TYPE_CLASS_TEXT),
              town = field("City", a.optString("city", city), InputType.TYPE_CLASS_TEXT),
              pin = field("PIN code", a.optString("pinCode"), InputType.TYPE_CLASS_NUMBER);
          latitudeInput =
              field(
                  "Latitude",
                  a.isNull("latitude") ? "" : a.optString("latitude"),
                  InputType.TYPE_CLASS_NUMBER
                      | InputType.TYPE_NUMBER_FLAG_DECIMAL
                      | InputType.TYPE_NUMBER_FLAG_SIGNED);
          longitudeInput =
              field(
                  "Longitude",
                  a.isNull("longitude") ? "" : a.optString("longitude"),
                  InputType.TYPE_CLASS_NUMBER
                      | InputType.TYPE_NUMBER_FLAG_DECIMAL
                      | InputType.TYPE_NUMBER_FLAG_SIGNED);
          label(
              "Location is optional for browsing. Save a delivery pin before ordering. Pickup and"
                  + " delivery use handover codes.",
              14,
              false);
          button("Use current location", () -> gps());
          button(
              "Save address",
              () -> {
                try {
                  String lat = latitudeInput.getText().toString(),
                      lon = longitudeInput.getText().toString();
                  JSONObject value =
                      j(
                          "name",
                          name.getText().toString(),
                          "phone",
                          phone.getText().toString(),
                          "addressLine1",
                          street.getText().toString(),
                          "locality",
                          locality.getText().toString(),
                          "city",
                          town.getText().toString(),
                          "pinCode",
                          pin.getText().toString(),
                          "latitude",
                          lat.isEmpty() ? null : Double.valueOf(lat),
                          "longitude",
                          lon.isEmpty() ? null : Double.valueOf(lon));
                  request(() -> api.post("/api/mobile/workspace", value), r -> home());
                } catch (Exception e) {
                  info("Enter valid delivery coordinates or leave both empty.");
                }
              });
        });
  }

  private void gps() {
    if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
            != PackageManager.PERMISSION_GRANTED
        && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
            != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(
          new String[] {
            Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION
          },
          41);
      return;
    }
    try {
      LocationManager manager = (LocationManager) getSystemService(LOCATION_SERVICE);
      stopGps();
      gpsListener =
          new LocationListener() {
            public void onLocationChanged(Location l) {
              if (gpsListener != this) return;
              if ("Your Mother Kitchen".equals(screen)) {
                stopGps();
                new AlertDialog.Builder(KitchenActivity.this).setTitle(t("Save kitchen pickup pin"))
                  .setMessage(t("Use your current location for kitchen pickups?"))
                  .setNegativeButton(t("Cancel"),null)
                  .setPositiveButton(t("Save"),(dialog,which)->request(()->api.post("/api/mother/kitchen/location",j("latitude",l.getLatitude(),"longitude",l.getLongitude(),"consent",true,"marketplaceRadiusKm",25)),result->mother())).show();
                return;
              }
              if (latitudeInput != null && longitudeInput != null) {
                latitudeInput.setText(String.valueOf(l.getLatitude()));
                longitudeInput.setText(String.valueOf(l.getLongitude()));
                info("Location added. Review and save your address.");
              }
              stopGps();
            }

            public void onStatusChanged(String p, int s, Bundle b) {}

            public void onProviderEnabled(String p) {}

            public void onProviderDisabled(String p) {}
          };
      boolean requested = false;
      for (String provider : manager.getProviders(true)) {
        if (!provider.equals(LocationManager.GPS_PROVIDER)
            && !provider.equals(LocationManager.NETWORK_PROVIDER)) continue;
        try {
          manager.requestSingleUpdate(provider, gpsListener, getMainLooper());
          requested = true;
        } catch (SecurityException | IllegalArgumentException unavailable) {
          // Try the other enabled provider if this one cannot be used.
        }
      }
      if (!requested) {
        stopGps();
        info("Location unavailable. Turn on device location and try again.");
        return;
      }
      LocationListener activeRequest = gpsListener;
      new android.os.Handler(getMainLooper()).postDelayed(() -> {
        if (gpsListener != activeRequest) return;
        stopGps();
        info("Could not get your current location. Try again with device location turned on.");
      }, 15000);
      info("Waiting for location…");
    } catch (Exception e) {
      stopGps();
      info("Location unavailable. Turn on device location and try again.");
    }
  }

  private void stopGps() {
    if (gpsListener != null) {
      try {
        ((LocationManager) getSystemService(LOCATION_SERVICE)).removeUpdates(gpsListener);
      } catch (Exception ignored) {
      }
      gpsListener = null;
    }
  }

  @Override
  public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
    super.onRequestPermissionsResult(request, permissions, results);
    if (request == 41) {
      if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) gps();
      else info("Location permission was declined. Browsing remains available.");
    }
  }

  private String inboxTime(String iso) {
    if (iso.isEmpty()) return "";
    try {
      SimpleDateFormat parser = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", Locale.US);
      SimpleDateFormat display = new SimpleDateFormat("d MMM, h:mm a 'IST'", Locale.forLanguageTag(language+"-IN"));
      display.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
      return display.format(parser.parse(iso));
    } catch (ParseException invalid) { return ""; }
  }

  private void activeOrders() {
    if(busy||paymentInProgress)return;
    request(()->api.get("/api/notifications?ordersOnly=1"),data->showInbox(data,null,true));
  }

  private void showInbox(JSONObject data, Button bell, boolean ordersOnly) {
    int unread = Math.max(0, data.optInt("unread"));
    String heading = ordersOnly?t("Active orders"):t("Notifications") + " · " + unread + " " + t("unread");
    if(bell!=null)bell.setContentDescription(heading);
    List<String> rows = new ArrayList<>();
    List<Runnable> actions = new ArrayList<>();
    boolean customer = role().equals("CUSTOMER");
    Runnable workspaceOrders = customer ? this::orders : this::home;
    for (String key : new String[]{ordersOnly?"activeWork":"items"}) {
      JSONArray list = data.optJSONArray(key);
      boolean active = key.equals("activeWork");
      for (int i=0; list!=null && i<list.length(); i++) {
        JSONObject item = list.optJSONObject(i);
        if (item == null) continue;
        String title = item.optString("title");
        String detail = active ? item.optString("detail") : item.optString("body");
        String when = inboxTime(item.optString(active ? "scheduledFor" : "createdAt", ""));
        String href = item.optString("href");
        StringBuilder row = new StringBuilder();
        if (active) row.append(t("Active orders")).append(" · ");
        else if (item.isNull("readAt")) row.append("● ");
        row.append(t(title));
        if (!detail.isEmpty()) row.append("\n").append(detail);
        if (active) {
          row.append("\n").append(t(item.optString("status").replace('_',' ')));
          if (!item.isNull("paymentStatus")) row.append(" · ").append(t(item.optString("paymentStatus").replace('_',' ')));
        }
        if (!when.isEmpty()) row.append("\n").append(when);
        rows.add(row.toString());
        Runnable target = null;
        if (customer && href.matches("/order-updates/[0-9a-fA-F-]{36}")) {
          String id = href.substring("/order-updates/".length());
          target = () -> track(j("id", id));
        } else if(customer&&href.startsWith("/customer/orders#order-"))target=workspaceOrders;
        else if (href.startsWith("/delivery/dashboard#school-deliveries")) target = this::riderSchool;
        else if (href.equals("/delivery/dashboard#asap-deliveries")) target = this::asapParcels;
        else if (href.equals("/asap")) target = this::asapMealDelivery;
        else if (href.equals("/school-tiffins")) target = this::scoofoo;
        else if (active || href.startsWith("/order-updates/") || href.startsWith("/delivery/dashboard")) target = workspaceOrders;
        final Runnable destination = target;
        actions.add(() -> {
          if (destination != null) destination.run();
          else new AlertDialog.Builder(this).setTitle(t(title)).setMessage(detail).setPositiveButton(t("OK"),null).show();
        });
      }
    }
    AlertDialog.Builder dialog = new AlertDialog.Builder(this).setTitle(heading).setNegativeButton(t("Close"), null);
    if(ordersOnly)dialog.setPositiveButton(t("View all orders"),(d,which)->workspaceOrders.run());
    if (rows.isEmpty()) dialog.setMessage(t(ordersOnly?"No active orders":"No updates"));
    else dialog.setAdapter(new ArrayAdapter<String>(this, android.R.layout.simple_list_item_1, rows) {
      @Override public View getView(int position, View convertView, ViewGroup parent) {
        TextView row = (TextView) super.getView(position, convertView, parent);
        row.setSingleLine(false);
        row.setTextSize(16);
        row.setTextColor(INK);
        row.setPadding(dp(16), dp(12), dp(16), dp(12));
        row.setLayoutParams(new AbsListView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return row;
      }
    }, (d, index) -> actions.get(index).run());
    AlertDialog inbox=dialog.show();
    if(inbox.getWindow()!=null)inbox.getWindow().setBackgroundDrawable(shape(ordersOnly?0xffedf6ef:0xfffffaf2));
  }

  private void orders() {
    if (practiceMode) {
      showOrders(practice.orders());
      return;
    }
    if (user == null) {
      signIn();
      return;
    }
    if (!role().equals("CUSTOMER")) {
      home();
      return;
    }
    page("Orders");
    label("Track your ASAP rider’s pickup and delivery status here.", 15, false);
    request(
        () -> api.get("/api/mobile/workspace"),
        d -> {
          workspace = d;
          showOrders(d.optJSONArray("orders"));
        });
  }

  private void showOrders(JSONArray rows) {
    page("Orders");
    button("Refresh orders", () -> orders());
    if (rows == null || rows.length() == 0) {
      label("No orders yet. Choose a meal to get started.", 17, false);
      button("Find kitchens", () -> home());
      return;
    }
    for(int pass=0;pass<2;pass++){
    label(pass==0?"Active orders":"Order history",19,true);
    int shown=0;
    for (int i = 0; i < rows.length(); i++) {
      JSONObject o = rows.optJSONObject(i);
      if (o == null || terminal(o.optString("status"))!=(pass==1)) continue;
      shown++;
      divider();
      String meals=join(o.optJSONArray("items"));
      label(meals.isEmpty()?t("Order details"):meals,18,true);
      label(
          o.optJSONObject("kitchen") == null ? "" : o.optJSONObject("kitchen").optString("name"),
          16,
          false);
      if(!o.optString("scheduledFor").isEmpty())label(inboxTime(o.optString("scheduledFor")),13,false);
      label(o.optString("status").replace('_', ' '), 16, true);
      label(money(o.optDouble("total")), 18, true);
      button("Track order", () -> track(o));
      button("Order again", () -> repeatOrder(o));
      if(!practiceMode&&"DELIVERED".equals(o.optString("status")))button("Share feedback",()->orderFeedback(o));
      button("Get help with this order", () -> orderHelp(o));
      if (!BuildConfig.TEST_PAYMENTS_ONLY && !practiceMode
          && o.optString("paymentStatus").equals("PENDING")
          && !o.optBoolean("cod") && !terminal(o.optString("status"))) {
        if (!o.isNull("payBy")) label(t("Pay by") + ": " + inboxTime(o.optString("payBy")), 16, true);
        button("Pay securely", () -> pay(o.optString("id")));
        button(
            "Already paid? Check status",
            () ->
                request(
                    () ->
                        api.post(
                            "/api/customer/razorpay",
                            j("action", "reconcile", "orderId", o.optString("id"))),
                    d -> orders()));
      }
      if (!BuildConfig.TEST_PAYMENTS_ONLY && !practiceMode
          && (o.optString("status").equals("ORDER_PLACED")
              || o.optString("status").equals("CONFIRMED")))
        button("Cancel order", () -> reviewCancellation(o.optString("id")));
      label(t("Order reference")+" · "+o.optString("orderNumber"),11,false);
    }
    if(shown==0)label(pass==0?"No active orders":"No orders yet",14,false);
    }
    showAvailableCredit();
  }

  private void reviewCancellation(String id) {
    String path = "/api/customer/orders/" + id + "/cancel";
    request(() -> api.post(path + "?preview=1", j()), preview -> {
      JSONObject split = preview.getJSONArray("refunds").getJSONObject(0);
      String quote = preview.getString("quote");
      String message = t("Cancellation fee") + ": " + money(split.getLong("feePaise") / 100.0)
          + "\n" + t("Refund") + " · Paustik Pay: " + money(split.getLong("walletPaise") / 100.0)
          + "\n" + t("Refund") + " · Razorpay: " + money(split.getLong("gatewayPaise") / 100.0);
      String[] reasons = {"PLANS_CHANGED", "ORDER_MISTAKE", "OTHER"};
      Spinner reason = new Spinner(this);
      reason.setMinimumHeight(dp(48));
      reason.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
          new String[]{t("Choose a reason"), t("Plans changed"), t("Ordered by mistake"), t("Other")}));
      AlertDialog confirm = new AlertDialog.Builder(this).setMessage(message).setView(reason)
          .setNegativeButton(t("Keep order"), null)
          .setPositiveButton(t("Cancel order"), (dialog, which) -> {
            int selected = reason.getSelectedItemPosition() - 1;
            if (selected >= 0) request(() -> api.cancelOrder(path, quote, reasons[selected]), result -> orders());
          }).show();
      confirm.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
      reason.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
        public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
          confirm.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(position > 0);
        }
        public void onNothingSelected(AdapterView<?> parent) {
          confirm.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
        }
      });
    });
  }

  private void orderHelp(JSONObject order) {
    String reference=order.optString("orderNumber");
    if(reference.isEmpty())reference="TEST-"+order.optString("id").substring(0,Math.min(8,order.optString("id").length())).toUpperCase(Locale.ROOT);
    final String message=OrderChoices.supportMessage(reference);
    new AlertDialog.Builder(this).setTitle(t("Get help with this order")).setMessage(reference+"\n\n"+t("Your order number is included. Add your question before sending."))
      .setNegativeButton(t("Cancel"),null).setNeutralButton(t("Email support"),(dialog,which)->{
        try {startActivity(new Intent(Intent.ACTION_SENDTO,Uri.parse("mailto:paustikdelivery@gmail.com?subject="+Uri.encode("Paustik order help")+"&body="+Uri.encode(message))));}catch(Exception unavailable){info("Email paustikdelivery@gmail.com for help.");}
      }).setPositiveButton(t("Chat on WhatsApp"),(dialog,which)->{
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://wa.me/918310219023?text="+Uri.encode(message))));}catch(Exception unavailable){info("Email paustikdelivery@gmail.com for help.");}
      }).show();
  }

  private void showRepeatMenu(JSONArray kitchens,JSONObject previous) {
    JSONObject kitchen=OrderChoices.repeatKitchen(kitchens,previous);
    if(kitchen==null){
      page("Order again");label("This kitchen has no available meal to repeat. Choose another kitchen or try later.",16,false);button("Find kitchens",()->home());return;
    }
    menu(kitchen);
    new AlertDialog.Builder(this).setTitle(t("Order again")).setMessage(t("Review current price, menu dates and availability before confirming. Your previous order will not be copied automatically.")).setPositiveButton(t("OK"),null).show();
  }

  private void repeatOrder(JSONObject order) {
    if(practiceMode){try{showRepeatMenu(practice.kitchens(),order.optJSONObject("kitchen")==null?new JSONObject():order.optJSONObject("kitchen"));}catch(Exception error){error(error);}return;}
    request(()->api.get("/api/mobile/workspace"),result->showRepeatMenu(result.optJSONArray("kitchens"),order.optJSONObject("kitchen")==null?new JSONObject():order.optJSONObject("kitchen")));
  }

  private void repeatTestOrder(JSONObject order) {
    request(()->api.get("/api/pilot?role=customer"),result->{
      JSONArray kitchens=result.optJSONArray("kitchens");JSONObject snapshot=order.optJSONObject("snapshot");
      String id=snapshot==null?"":snapshot.optString("kitchenId");
      for(int i=0;kitchens!=null&&i<kitchens.length();i++)if(kitchens.getJSONObject(i).optString("id").equals(id)){
        pilotMenu(kitchens.getJSONObject(i));info("Review current price, menu dates and availability before confirming. Your previous order will not be copied automatically.");return;
      }
      pilotHome();info("This kitchen has no available meal to repeat. Choose another kitchen or try later.");
    });
  }

  private static boolean terminal(String status) {
    return status.equals("DELIVERED") || status.equals("CANCELLED") || status.equals("FAILED");
  }

  private void track(JSONObject o) {
    page("Track order");
    if (practiceMode) {
      label(o.optString("orderNumber"), 17, true);
      label(o.optString("status").replace('_', ' '), 23, true);
      label("Practice simulation. No courier is dispatched.", 15, false);
      String[] stages = {
        "ORDER_PLACED",
        "CONFIRMED",
        "PREPARING",
        "READY_FOR_PICKUP",
        "PICKED_UP",
        "OUT_FOR_DELIVERY",
        "DELIVERED"
      };
      int n = Arrays.asList(stages).indexOf(o.optString("status"));
      if (n >= 0 && n < stages.length - 1) {
        String next = stages[n + 1];
        button(
            "Simulate next stage",
            () -> {
              try {
                practice.advance(o.optString("id"), next);
                o.put("status", next);
                track(o);
              } catch (Exception e) {
                error(e);
              }
            });
      }
      return;
    }
    request(
        () -> {
          JSONObject data=api.get("/api/marketplace/tracking?orderId=" + Uri.encode(o.optString("id")));
          try { data.put("photoData",loadOrderPhotoData(o,false)); } catch(Exception unavailable){data.put("photoError",true);}
          return data;
        },
        d -> {
          label(join(o.optJSONArray("items")), 20, true);
          label(money(o.optDouble("total")),16,true);
          label(d.optString("orderStatus").replace('_', ' '), 24, true);
          if (!d.isNull("handoverCode")) {
            label("Delivery handover code", 16, true);
            label(d.optString("handoverCode"), 32, true);
            label("Share this code only when your meal arrives.", 14, false);
          }
          renderOrderTimeline(d,o,false);
          button("Refresh tracking", () -> track(o));
          button("Preparation & handover photos", () -> orderPhotos(o));
          label(t("Order reference")+" · "+d.optString("orderNumber"),11,false);
        });
  }

  private void orderPhotos(JSONObject order) {
    orderPhotos(order, false);
  }

  private void orderPhotos(JSONObject order, boolean pilot) {
    page("Preparation & handover photos");
    label(order.optString("orderNumber"), 18, true);
    label(pilot ? "Test order photos are practice evidence only. No real meal or courier handover." : "Photos uploaded by the kitchen. They show the meal and parcel at preparation and courier handover; they are not a food-safety certification.", 14, false);
    request(() -> loadOrderPhotoData(order, pilot), result -> {
      JSONArray photos = result.optJSONArray("photos");
      for (String stage : new String[] {"PREPARED", "HANDOVER"}) renderOrderPhoto(stage, photos);
      button("Refresh photos", () -> orderPhotos(order, pilot));
      button("Track order", () -> { if (pilot) pilotHome(); else track(order); });
    }, () -> {
      label("Order photos could not load. Please retry.", 15, false);
      button("Refresh photos", () -> orderPhotos(order, pilot));
      button("Track order", () -> { if (pilot) pilotHome(); else track(order); });
    });
  }


  private JSONObject loadOrderPhotoData(JSONObject order, boolean pilot) throws Exception {
      JSONObject result = api.get("/api/order-photos?orderId=" + Uri.encode(order.optString("id")) + (pilot ? "&pilot=1" : ""));
      JSONArray photos = result.optJSONArray("photos");
      for (int i = 0; photos != null && i < photos.length(); i++) {
        JSONObject photo = photos.getJSONObject(i);
        String stage = photo.optString("stage");
        if (!stage.equals("PREPARED") && !stage.equals("HANDOVER")) continue;
        try {
          byte[] bytes = pilot ? api.orderPhoto(order.optString("id"), stage, true) : api.orderPhoto(order.optString("id"), stage);
          photo.put("pixels", android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP));
        } catch (Exception unavailable) { photo.put("unavailable", true); }
      }
      return result;
  }

  private void renderOrderPhoto(String stage, JSONArray photos) {
    try {
        divider(); label(stage.equals("PREPARED") ? "Prepared meal photo" : "Courier handover photo", 19, true);
        if(stage.equals("HANDOVER"))label("Packed parcel at courier handover",13,false);
        JSONObject photo = null;
        for (int i = 0; photos != null && i < photos.length(); i++)
          if (stage.equals(photos.getJSONObject(i).optString("stage"))) photo = photos.getJSONObject(i);
        if (photo == null) { label("Not uploaded yet", 15, false); return; }
        label(displaySchedule(photo.optString("createdAt")), 13, false);
        if (!photo.has("pixels")) { label("Photo could not load. Refresh to retry.", 15, false); return; }
        byte[] bytes = android.util.Base64.decode(photo.getString("pixels"), android.util.Base64.NO_WRAP);
        BitmapFactory.Options bounds = new BitmapFactory.Options(); bounds.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
        if (bounds.outWidth < 1 || bounds.outHeight < 1 || bounds.outWidth > 640 || bounds.outHeight > 640) {
          label("Photo could not load. Refresh to retry.", 15, false); return;
        }
        Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        if (bitmap == null) { label("Photo could not load. Refresh to retry.", 15, false); return; }
        ImageView image = new ImageView(this); image.setTag("photo:" + stage);
        image.setImageBitmap(bitmap); image.setAdjustViewBounds(true); image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        image.setContentDescription(t(stage.equals("PREPARED") ? "Prepared meal photo" : "Courier handover photo"));
        body.addView(image, new LinearLayout.LayoutParams(-1, -2));

    } catch(Exception error) { label("Photo could not load. Refresh to retry.",15,false); }
  }

  private void renderOrderTimeline(JSONObject data, JSONObject order, boolean pilot) {
    label("Order progress",21,true);
    JSONObject photoData=data.optJSONObject("photoData");
    for(OrderTimeline.Step step:OrderTimeline.build(data.optString("orderStatus",data.optString("status")),data.optJSONArray("events"))){
      divider();
      TextView title=label(step.label,18,true);title.setTag("timeline:"+step.status);title.setContentDescription(step.state);
      label(step.state.equals("current")?"Current stage":step.state.equals("recorded")?"Update received":step.state.equals("passed")?"Earlier stage":step.state.equals("stopped")?"Not reached":"Awaiting update",13,false);
      if(!step.at.isEmpty()) label(displaySchedule(step.at),13,false);
      if(!step.photo.isEmpty()){
        if(data.optBoolean("photoError")) label("Order photos could not load. Please retry.",14,false);
        else renderOrderPhoto(step.photo,photoData==null?null:photoData.optJSONArray("photos"));
      }
    }
    label("Photos are kitchen uploads, not independent food-safety verification. A photo does not change the order status.",13,false);
  }

  private void savePaymentContext() {
    getPreferences(0).edit().putString("pendingPaymentOrder", paymentOrder)
        .putBoolean("pendingPaymentPilot", paymentPilot).commit();
  }

  private void clearPilotAttempt() {
    getPreferences(0).edit().remove("pilotSelection").remove("pilotRequestKey").apply();
  }

  private void pilotHome() {
    if (user == null) { signIn(); return; }
    page("Test payments & refunds");
    label("Fictional kitchens · Razorpay Test only · No real money or food delivery", 16, true);
    button("Refresh Test orders", () -> pilotHome());
    request(() -> api.get("/api/pilot?role=customer"), d -> {
      label("Your private practice orders. Live orders and wallet stay separate.", 15, false);
      JSONArray orders = d.optJSONArray("orders");
      for (int i=0; orders!=null && i<orders.length(); i++) {
        final JSONObject o=orders.getJSONObject(i), snapshot=o.optJSONObject("snapshot");
        final String id=o.getString("id"), status=o.optString("status"), payment=o.optString("paymentStatus");
        divider();
        label(String.format(Locale.ROOT,"TEST-%s",id.substring(0,Math.min(8,id.length())).toUpperCase(Locale.ROOT)), 17, true);
        label(snapshot==null?"":snapshot.optString("mealName"), 19, true);
        label(money(o.optInt("amountPaise")/100.0)+" · "+t(status.replace('_',' ')), 16, false);
        button("Track Test order", () -> pilotTrack(o));
        button("Get help with this order", () -> orderHelp(o));
        button("Order again", () -> repeatTestOrder(o));
        button("Preparation & handover photos", () -> orderPhotos(o, true));
        if (payment.equals("PENDING")) button("Check Test payment", () -> pilotCheckPayment(id));
        if (status.equals("CANCELLED") && !payment.equals("PENDING")) {
          label(payment.equals("REFUNDED")?"Test refund completed":payment.equals("REFUND_PENDING")?"Test refund pending":"Test refund not confirmed", 16, true);
          button("Check Test refund", () -> request(() -> api.post("/api/pilot",j("action","refund","orderId",id)), result -> {
            pilotHome(); new AlertDialog.Builder(this).setMessage(t(PaymentSafety.refundMessage(result))).setPositiveButton(t("OK"),null).show();
          }));
        }
        if (Arrays.asList("PAYMENT_PENDING","ORDER_PLACED","CONFIRMED").contains(status)) {
          final boolean paid=payment.equals("CAPTURED");
          button(paid?"Cancel & refund Test payment":"Cancel unpaid practice order", () ->
            new AlertDialog.Builder(this).setMessage(t(paid?"Cancel this practice order and request its full Razorpay Test refund? No real money moves.":"Cancel this unpaid practice order? No refund is needed."))
              .setNegativeButton(t("Keep order"),null).setPositiveButton(t("Confirm Test cancellation"),(a,w) ->
                request(() -> api.post("/api/pilot",j("action","advance","orderId",id,"role","customer","status","CANCELLED")),result -> {
                  clearPilotAttempt();pilotHome();new AlertDialog.Builder(this).setMessage(t(PaymentSafety.refundMessage(result))).setPositiveButton(t("OK"),null).show();
                })).show());
        }
        JSONArray events=o.optJSONArray("events");
        for (int n=0;events!=null&&n<events.length();n++) {
          JSONObject event=events.getJSONObject(n);
          if (event.optString("status").startsWith("REFUND")) label(event.optString("detail"),14,false);
        }
      }
      divider();
      if (!d.optBoolean("checkoutReady")) { label("Test checkout is unavailable. Live keys are never used here.",16,false); return; }
      label("Choose a Test kitchen",21,true);
      JSONArray kitchens=d.optJSONArray("kitchens");
      for(int i=0;kitchens!=null&&i<kitchens.length();i++) {
        final JSONObject kitchen=kitchens.getJSONObject(i);
        label(kitchen.optString("area")+" · "+kitchen.optString("name"),17,true);
        button("View Test menu", () -> pilotMenu(kitchen));
      }
    });
  }

  private void pilotTrack(JSONObject order) {
    page("Track Test order");
    label("Test order photos are practice evidence only. No real meal or courier handover.",15,false);
    request(() -> {
      JSONObject data=new JSONObject(order.toString());
      try { data.put("photoData",loadOrderPhotoData(order,true)); } catch(Exception unavailable){data.put("photoError",true);}
      return data;
    },data -> {
      label(data.optString("status").replace('_',' '),19,true);
      renderOrderTimeline(data,order,true);
      button("Refresh Test orders", () -> pilotHome());
      button("Test payments & refunds", () -> pilotHome());
    });
  }

  private void pilotMenu(JSONObject kitchen) {
    page("Test menu");label("Fictional kitchens · Razorpay Test only · No real money or food delivery",15,true);
    JSONArray meals=kitchen.optJSONArray("meals");
    for(int i=0;meals!=null&&i<meals.length();i++) {
      final JSONObject meal=meals.optJSONObject(i);if(meal==null)continue;
      divider();label(meal.optString("name"),21,true);label(meal.optString("description"),16,false);
      label(money(meal.optDouble("price")),18,true);
      label("Price per serving · Delivery shown at checkout",13,false);
      label(t("Allergens")+": "+mealDetailValue(meal,"allergens","Not provided"),14,true);
      button("Ingredients & allergens", () -> mealDetails(meal));
      if(meal.optInt("servings")>0)button("Choose Test meal", () -> pilotCheckout(kitchen,meal));
    }
    button("Test payments & refunds", () -> pilotHome());
  }

  private void pilotCheckout(JSONObject kitchen, JSONObject meal) {
    page("Test checkout");
    label("No real payment or food delivery. This uses Razorpay Test Mode only.",16,true);
    label(meal.optString("name"),22,true);
    int available=Math.max(1,Math.min(3,meal.optInt("servings")));
    String[] quantities=new String[available];for(int i=0;i<available;i++)quantities[i]=String.valueOf(i+1);
    Spinner quantity=choice("Servings",quantities);
    Spinner days=choice("Meal days",meal.optBoolean("oneTimeOnly")?new String[]{"1"}:new String[]{"1","3","4","5","6","7"});
    EditText date=field("First serving date (YYYY-MM-DD)",PracticeStore.date(0),InputType.TYPE_CLASS_DATETIME);
    TextView total=label("",21,true);
    Runnable update=()->total.setText(t("Test total")+": "+money((meal.optDouble("price")*Integer.parseInt(quantity.getSelectedItem().toString())+9)*Integer.parseInt(days.getSelectedItem().toString())));
    AdapterView.OnItemSelectedListener listener=new AdapterView.OnItemSelectedListener(){public void onItemSelected(AdapterView<?> p,View v,int n,long id){update.run();}public void onNothingSelected(AdapterView<?> p){}};
    quantity.setOnItemSelectedListener(listener);days.setOnItemSelectedListener(listener);update.run();
    label("Includes ₹9 sample delivery per day. No actual delivery or charge.",14,false);
    CheckBox acknowledge=new CheckBox(this);acknowledge.setTag("ack:Test checkout");acknowledge.setText(t("I understand this is Test Mode, with no real payment or food delivery."));acknowledge.setMinHeight(dp(48));body.addView(acknowledge);
    button("Review Test order", () -> {
      if(!acknowledge.isChecked()){info("Confirm the Test-only acknowledgement before continuing.");return;}
      String serviceDate=date.getText().toString().trim();if(!serviceDate.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")){date.setError(t("Use YYYY-MM-DD"));return;}
      int q=Integer.parseInt(quantity.getSelectedItem().toString()),n=Integer.parseInt(days.getSelectedItem().toString());
      new AlertDialog.Builder(this).setTitle(t("Review Test order")).setMessage(total.getText()+"\n"+serviceDate+"\n"+t("No real payment or food delivery. This uses Razorpay Test Mode only."))
        .setNegativeButton(t("Cancel"),null).setPositiveButton(t("Open Razorpay Test checkout"),(a,w)->startPilotPayment(kitchen,meal,q,n,serviceDate)).show();
    });
  }

  private void startPilotPayment(JSONObject kitchen,JSONObject meal,int quantity,int days,String date) {
    String selection=kitchen.optString("id")+"|"+meal.optString("id")+"|"+quantity+"|"+days+"|"+date;
    String key=getPreferences(0).getString("pilotRequestKey","");
    if(!selection.equals(getPreferences(0).getString("pilotSelection",""))||key.isEmpty()) {
      key=UUID.randomUUID().toString();getPreferences(0).edit().putString("pilotSelection",selection).putString("pilotRequestKey",key).commit();
    }
    final String requestKey=key;
    request(() -> api.post("/api/pilot",j("action","checkout","requestKey",requestKey,"kitchenId",kitchen.optString("id"),"mealId",meal.optString("id"),"quantity",quantity,"days",days,"serviceDate",date,"acknowledged",true)),d -> {
      if(d.optBoolean("paid")){clearPilotAttempt();pilotHome();return;}
      PaymentSafety.requireTestCheckout(d);
      paymentOrder=d.getString("orderId");paymentPilot=true;savePaymentContext();
      openPilotCheckout(d);
    });
  }

  // Separate method permits JVM tests to verify SDK launch arguments without opening payment UI.
  void openPilotCheckout(JSONObject d) throws Exception {
    PaymentSafety.requireTestCheckout(d);
    Checkout checkout=new Checkout();checkout.setKeyID(d.getString("key"));
    JSONObject options=j("name","Paustik Pilot","description","Test payment only — no food delivery","order_id",d.getString("providerOrderId"),"amount",d.getInt("amount"),"currency","INR","theme",j("color","#245a43"));
    paymentInProgress=true;
    try{checkout.open(this,options);}catch(Exception e){paymentInProgress=false;throw e;}
  }

  private void pilotCheckPayment(String orderId) {
    request(() -> api.post("/api/pilot",j("action","reconcile","orderId",orderId)),d -> {
      if(d.optBoolean("paid"))clearPilotAttempt();
      String message=d.optBoolean("refunded")||d.optBoolean("refundPending")?PaymentSafety.refundMessage(d):d.optBoolean("paid")?"Test payment confirmed.":"No captured Test payment found yet. You can retry the same order.";
      pilotHome();new AlertDialog.Builder(this).setMessage(t(message)).setPositiveButton(t("OK"),null).show();
    });
  }

  private void confirmPilotPayment(String paymentId,PaymentData data) {
    if(paymentOrder.isEmpty()||data==null){pilotHome();return;}
    final String orderId=paymentOrder;
    request(() -> api.post("/api/pilot",j("action","confirm","orderId",orderId,"paymentId",paymentId,"signature",data.getSignature())),d -> {
      if(d.optBoolean("paid")){clearPilotAttempt();paymentOrder="";savePaymentContext();}
      String message=d.optBoolean("refunded")||d.optBoolean("refundPending")?PaymentSafety.refundMessage(d):d.optBoolean("paid")?"Test payment confirmed.":"Test payment confirmation is pending. Check its status before retrying.";
      pilotHome();new AlertDialog.Builder(this).setMessage(t(message)).setPositiveButton(t("OK"),null).show();
    });
  }

  private void pay(String id) {
    if (BuildConfig.TEST_PAYMENTS_ONLY) { info("Testing APK only opens Test payments. No live payment was started."); return; }
    paymentOrder = id;
    paymentPilot = false;
    savePaymentContext();
    request(
        () -> api.post("/api/customer/razorpay", j("action", "checkout", "orderId", id)),
        d -> {
          Checkout checkout = new Checkout();
          checkout.setKeyID(d.getString("key"));
          JSONObject options =
              j(
                  "name",
                  "Paustik",
                  "description",
                  d.optString("description"),
                  "order_id",
                  d.getString("providerOrderId"),
                  "amount",
                  d.getInt("amount"),
                  "currency",
                  d.getString("currency"),
                  "theme",
                  j("color", "#245a43"),
                  "prefill",
                  j("email", user == null ? "" : user.optString("email")));
          paymentInProgress = true;
          try { checkout.open(this, options); } catch (Exception e) { paymentInProgress = false; throw e; }
        });
  }

  @Override
  public void onPaymentSuccess(String id, PaymentData data) {
    paymentInProgress = false;
    if (paymentPilot) { confirmPilotPayment(id, data); return; }
    if (paymentOrder.isEmpty() || data == null) {
      info("Check your order payment status before retrying.");
      return;
    }
    request(
        () ->
            api.post(
                "/api/customer/razorpay",
                j(
                    "action",
                    "confirm",
                    "orderId",
                    paymentOrder,
                    "paymentId",
                    id,
                    "signature",
                    data.getSignature())),
        r -> {
          orders();
          new AlertDialog.Builder(this)
              .setMessage(
                  t(
                      r.optBoolean("refundReviewRequired")
                          ? "Payment received after cancellation. Contact support for refund"
                              + " review."
                          : r.optBoolean("paid")
                              ? "Payment confirmed."
                              : "Payment confirmation is pending. Check order status."))
              .setPositiveButton(t("OK"), null)
              .show();
        });
  }

  @Override
  public void onPaymentError(int code, String description, PaymentData data) {
    paymentInProgress = false;
    if (paymentPilot) {
      page("Test payment status");
      label("Test payment did not complete. Check its status before retrying. No real money was charged.", 17, false);
      if (!paymentOrder.isEmpty()) button("Check Test payment", () -> pilotCheckPayment(paymentOrder));
      button("Test payments & refunds", () -> pilotHome());
      return;
    }
    page("Payment status");
    label("Payment did not complete. Check your bank or UPI app before retrying.", 17, false);
    button("Check order payment status", () -> orders());
  }

  private void products() {
    if (practiceMode) {
      page("Paustik Pantry");
      addArtwork(body, R.drawable.paustik_homemade, 128);
      label(
          "Practice meals are available from Home. Real homemade products require sign-in.",
          17,
          false);
      button("Home", () -> home());
      return;
    }
    if (user == null) {
      signIn();
      return;
    }
    if (role().equals("MOTHER")) {
      motherProduct();
      return;
    }
    if (!role().equals("CUSTOMER")) {
      home();
      return;
    }
    page("Paustik Pantry");
    label("Pickles, snacks & packaged foods",16,false);
    addArtwork(body, R.drawable.paustik_homemade, 128);
    request(
        () -> api.get("/api/marketplace/products"),
        d -> {
          JSONArray rows = d.optJSONArray("products");
          if (rows == null || rows.length() == 0)
            label("No homemade products listed yet.", 16, false);
          for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject p = rows.optJSONObject(i);
            divider();
            productImage(p, 110);
            label(p.optString("name"), 21, true);
            label(p.optString("kitchen"), 14, false);
            label(money(p.optDouble("price")) + " / " + p.optString("unitLabel"), 18, true);
            button("View details", () -> productDetails(p));
          }
        });
  }

  private void productImage(JSONObject product, int height) { productImage(body,product,height); }
  private void productImage(LinearLayout parent,JSONObject product,int height) {
    if (!product.optBoolean("hasImage")) return;
    ImageView view = new ImageView(this);
    view.setContentDescription(product.optString("name"));
    view.setScaleType(ImageView.ScaleType.CENTER_INSIDE);
    view.setBackground(shape(0xffedf2e8));
    parent.addView(view, new LinearLayout.LayoutParams(-1, dp(height)));
    imageWorker.execute(() -> {
      Bitmap photo = null;
      try {
        byte[] bytes = api.productPhoto(product.optString("id"));
        photo = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
      } catch (Exception ignored) {
        // Show the photo status on the current screen without interrupting browsing.
      }
      Bitmap bitmap = photo;
      runOnUiThread(() -> {
        if (!view.isAttachedToWindow()) return;
        if (bitmap != null) view.setImageBitmap(bitmap);
        else view.setVisibility(View.GONE);
      });
    });
  }

  private void productDetails(JSONObject product) {
    page("Product details");
    button("Back to food shop", () -> products());
    productImage(product, 220);
    label(product.optString("name"), 26, true);
    label(product.optString("kitchen"), 15, false);
    label(money(product.optDouble("price")) + " / " + product.optString("unitLabel"), 20, true);
    label(product.optString("description", ""), 15, false);
    label(t("Ingredients") + ": " + mealDetailValue(product, "ingredients", "Not provided"), 15, false);
    label(t("Allergens") + ": " + mealDetailValue(product, "allergens", "Not provided"), 15, false);
    label(t("Storage instructions") + ": " + product.optString("storage"), 15, false);
    label(t("Preparation") + ": " + product.optInt("prepMinutes") + " " + t("min + travel"), 14, false);
    int min = product.optInt("minQuantity", 1);
    int max = Math.min(100, product.optInt("stock"));
    label(t("Units available") + ": " + product.optInt("stock"), 14, true);
    if (max < min) { label("Sold out", 16, true); return; }
    if (!product.optBoolean("serviceable", true)) { button("Check delivery address", () -> address()); return; }
    if (!product.optBoolean("deliveryAvailable", true)) { label("No delivery partners online. Please try later.", 15, false); return; }
    String[] units = new String[max - min + 1];
    for (int i = 0; i < units.length; i++) units[i] = String.valueOf(min + i);
    Spinner quantity = choice("Units", units);
    button("Review product order", () -> request(
        () -> api.post("/api/marketplace/product-requests", j(
            "action", "create", "productId", product.optString("id"), "quantity", min + quantity.getSelectedItemPosition())),
        created -> productQuote(created.getString("id"))));
  }

  static JSONObject paymentChoice(JSONObject data, boolean skip) throws JSONException {
    if (skip) data.put("skipWallet", true);
    else data.remove("skipWallet");
    return data;
  }

  private void creditChoice(JSONObject quote, Runnable toggle) {
    if (!quote.optBoolean("cod")) {
      if (quote.optBoolean("walletReview")) label("Credit under review", 15, false);
      else if (quote.has("eligibleCredit")) {
        label(t("Available credit") + ": " + money(quote.optDouble("eligibleCredit")), 15, false);
        if (quote.optDouble("eligibleCredit") > 0)
          button(quote.optBoolean("skipWallet") ? "Use Paustik Pay" : "Use Razorpay only", toggle);
      }
      label(t("Wallet applied") + ": " + money(quote.optDouble("walletApplied")), 15, false);
    }
    label(t("Balance due") + ": " + money(quote.optDouble("amountDue")), 19, true);
  }

  private void productQuote(String id) {
    productQuote(id, false, false);
  }

  private void productQuote(String id, boolean skip, boolean cash) {
    request(() -> api.post("/api/checkout/quote",
        paymentChoice(j("productRequestId", id, "cod", cash), !cash && skip)), quote -> {
      page("Checkout");
      label(t("Total") + ": " + money(quote.getDouble("total")), 24, true);
      label(t("Delivery") + ": " + money(quote.getDouble("deliveryFee")), 16, false);
      label(cash ? "Pay on delivery" : "Pay online", 16, true);
      creditChoice(quote, () -> productQuote(id, !skip, false));
      button(cash ? "Pay online" : "Pay on delivery", () -> productQuote(id, skip, !cash));
      button("Place product order", () -> request(() -> api.get("/api/marketplace/product-requests"), list -> {
        JSONArray rows = list.getJSONArray("requests");
        for (int i = 0; i < rows.length(); i++) {
          JSONObject row = rows.getJSONObject(i);
          if (!row.optString("id").equals(id)) continue;
          request(() -> api.post("/api/marketplace/product-requests",
              paymentChoice(j("action", "confirm", "requestId", id, "version", row.getInt("version"),
                  "quoteId", quote.getString("quoteId"), "cod", cash), !cash && skip)), saved -> orders());
          return;
        }
        info("Refresh products and try again.");
      }));
    });
  }

  private void mother() {
    page("Your Mother Kitchen");
    addArtwork(body, R.drawable.paustik_kitchen, 128);
    button("ASAP Delivery", this::asapMealDelivery);
    button("Refresh orders", () -> mother());
    button("Add a meal", () -> mealEditor(false));
    button("Reuse a saved dish",this::savedDishes);
    button("Repeat weekly menu",this::repeatWeeklyMenu);
    button("One-day special", () -> mealEditor(true));
    button("Add homemade product", () -> motherProduct());
    button("How local delivery works", this::deliveryInformation);
    request(
        () -> api.get("/api/mother/menu"),
        d -> {
          workspace = d;
          JSONObject k = d.optJSONObject("kitchen");
          label(k == null ? "" : k.optString("name"), 23, true);
          if(k!=null && !k.optBoolean("hasLocation")) button("Add your kitchen pickup pin", this::gps);
          if(k!=null && k.optBoolean("hasLocation") && k.optBoolean("approved") && k.optBoolean("acceptingOrders"))
            button("Publish weekly menu",()->new AlertDialog.Builder(this).setTitle(t("Publish weekly menu"))
              .setMessage(t("Publish all upcoming draft meals?")).setNegativeButton(t("Cancel"),null)
              .setPositiveButton(t("Publish"),(dialog,which)->request(()->api.post("/api/mother/menu/publish",j()),result->mother())).show());
          if (k != null && !k.optBoolean("approved"))
            label("Your kitchen is awaiting approval. You can save drafts.", 16, false);
          label(t("Recorded earnings") + ": " + money(d.optDouble("earningsRecorded")), 20, true);
          JSONArray rows = d.optJSONArray("orders");
          label("Incoming orders", 23, true);
          for (int i = 0; rows != null && i < rows.length(); i++) {
            JSONObject o = rows.getJSONObject(i);
            divider();
            label(o.optString("orderNumber"), 18, true);
            label(join(o.optJSONArray("items")), 15, false);
            label(o.optString("status").replace('_', ' '), 15, true);
            String s = o.optString("status");
            if (s.equals("ORDER_PLACED")) motherAction(o, "Accept order", "CONFIRMED");
            if (s.equals("CONFIRMED")) motherAction(o, "Start cooking", "PREPARING");
            if (s.equals("PREPARING")) motherAction(o, "Ready for pickup", "READY_FOR_PICKUP");
            if (s.equals("PREPARING")
                || s.equals("READY_FOR_PICKUP")
                || s.equals("DELIVERY_ASSIGNED")) {
              button("Prepared meal photo", () -> pickPhoto(o.optString("id"), "PREPARED"));
              if (!s.equals("PREPARING"))
                button("Courier handover photo", () -> pickPhoto(o.optString("id"), "HANDOVER"));
            }
            if (s.equals("DELIVERY_ASSIGNED"))
              button(
                  "Show pickup code",
                  () ->
                      request(
                          () ->
                              api.get(
                                  "/api/mother/pickup-code?orderId="
                                      + Uri.encode(o.optString("id"))),
                          code -> {
                            new AlertDialog.Builder(this)
                                .setTitle(t("Pickup code"))
                                .setMessage(code.optString("code", code.optString("pickupCode")))
                                .setPositiveButton(t("OK"), null)
                                .show();
                          }));
          }
          label("Scheduled meals", 23, true);
          JSONArray menus = d.optJSONArray("menus");
          label("Publish at least three different dates in the same meal period to show a subscription.",16,false);
          for (int i = 0; menus != null && i < menus.length(); i++) {
            JSONObject m = menus.getJSONObject(i);
            label(m.optString("name")+" · "+money(m.optDouble("price")),17,true).setTextColor(INK);
      label(m.optString("serviceDate")+" · "+m.optString("deliveryTime")+" · "+m.optInt("servings")+" "+t("servings"),15,false).setTextColor(INK);
          }
          button("Customer feedback",this::partnerFeedback);
        });
  }

  private void motherAction(JSONObject order, String title, String status) {
    button(
        title,
        () ->
            request(
                () ->
                    api.call(
                        "PATCH",
                        "/api/mother/orders/" + order.optString("id"),
                        j("status", status)),
                r -> mother()));
  }

  private void mealHints(EditText name, EditText description, Spinner type, LinearLayout hints) {
    String[][] recipes = {
      {"Roti Paneer Sabji Meal","Roti served with paneer sabji.","2"},
      {"Roti Paneer Butter Masala","Roti paired with paneer butter masala.","2"},
      {"Paneer Rice Bowl","Rice topped with paneer curry.","2"},
      {"Palak Paneer with Roti","Paneer in a spinach gravy served with roti.","2"},
      {"Roti Sabji Meal","Roti served with vegetable sabji.","0"},
      {"Dal Rice Meal","Rice served with dal.","0"},
      {"Dalma Rice Meal","Rice served with Odia dalma, a lentil and vegetable dish.","0"},
      {"Rajma Rice Meal","Kidney bean curry served with rice.","0"},
      {"Chole Roti Meal","Chickpea curry served with roti.","0"},
      {"Idli Sambar","Steamed idli served with sambar.","0"},
      {"Masala Dosa","Dosa filled with potato masala.","0"},
      {"Vegetable Khichdi","Rice and lentils cooked together with vegetables.","0"},
      {"Egg Curry Rice Meal","Egg curry served with rice.","1"},
      {"Chicken Curry Rice Meal","Chicken curry served with rice.","3"},
      {"Desi Chicken Roti Meal","Desi chicken curry served with roti.","4"},
      {"Mutton Curry Rice Meal","Mutton curry served with rice.","5"},
      {"Mushroom Masala Roti Meal","Mushroom masala served with roti.","6"},
      {"Fish Curry Rice Meal","Fish curry served with rice.","7"}
    };
    name.addTextChangedListener(new android.text.TextWatcher() {
      String previous = "";
      int suggested = 0;
      boolean applying;
      public void beforeTextChanged(CharSequence s,int start,int count,int after){}
      public void onTextChanged(CharSequence s,int start,int before,int count){}
      private void choose(String[] recipe){
        applying=true;
        name.setText(recipe[0]);
        name.setSelection(name.length());
        String existing=inputValue(description);
        if(existing.isEmpty() || existing.equals(previous)){
          previous=recipe[1];
          description.setText(previous);
        }
        if(type.getSelectedItemPosition()==suggested){
          suggested=Integer.parseInt(recipe[2]);
          type.setSelection(suggested);
        }
        hints.removeAllViews();
        applying=false;
      }
      public void afterTextChanged(android.text.Editable text){
        if(applying)return;
        hints.removeAllViews();
        String query=text.toString().toLowerCase(Locale.ROOT).trim();
        String[] words=query.replaceAll("\\bchapati\\b","roti").replaceAll("\\bsabzi\\b","sabji").split("[^a-z0-9]+");
        if(query.replaceAll("\\b(and|with|meal)\\b|[^a-z0-9]","").length()<2)return;
        for(String[] recipe:recipes){
          if(recipe[0].equalsIgnoreCase(query)){choose(recipe);return;}
          String title=" "+recipe[0].toLowerCase(Locale.ROOT);
          boolean match=true;
          for(String word:words)
            if(!word.matches("and|with|meal")&&!title.contains(" "+word)){match=false;break;}
          if(!match||hints.getChildCount()>=3)continue;
          Button item=new Button(KitchenActivity.this);
          item.setAllCaps(false);
          item.setText(recipe[0]+" · "+type.getItemAtPosition(Integer.parseInt(recipe[2])));
          item.setOnClickListener(v->choose(recipe));
          hints.addView(item);
        }
      }
    });
  }

  private void repeatWeeklyMenu(){
    page("Repeat weekly menu");
    request(()->api.get("/api/mother/menu/repeat-week"),data->{
      JSONArray weeks=data.optJSONArray("weeks");
      if(weeks==null||weeks.length()==0){label("No published meals yet",16,false);button("Back",this::mother);return;}
      String[] options=new String[weeks.length()];
      for(int i=0;i<weeks.length();i++){JSONObject w=weeks.optJSONObject(i);options[i]=w.optString("start")+" – "+w.optString("end")+" · "+w.optInt("count");}
      Spinner source=choice("Source week",options);
      Calendar monday=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));do{monday.add(Calendar.DATE,1);}while(monday.get(Calendar.DAY_OF_WEEK)!=Calendar.MONDAY);
      EditText target=field("Destination week",String.format(Locale.US,"%04d-%02d-%02d",monday.get(Calendar.YEAR),monday.get(Calendar.MONTH)+1,monday.get(Calendar.DAY_OF_MONTH)),InputType.TYPE_CLASS_DATETIME);
      target.setFocusable(false);target.setOnClickListener(v->new DatePickerDialog(this,(picker,y,m,d)->target.setText(String.format(Locale.US,"%04d-%02d-%02d",y,m+1,d)),monday.get(Calendar.YEAR),monday.get(Calendar.MONTH),monday.get(Calendar.DAY_OF_MONTH)).show());
      EditText stock=field("Servings per day","10",InputType.TYPE_CLASS_NUMBER);
      label("Saved as draft. Review and publish when ready.",16,false);
      button("Save draft",()->{
        int count;try{count=Integer.parseInt(stock.getText().toString());}catch(NumberFormatException e){count=0;}
        if(count<1||count>200){stock.setError("1–200");return;}
        JSONObject body=j("cycleId",weeks.optJSONObject(source.getSelectedItemPosition()).optString("id"),"target",target.getText().toString(),"servings",count,"publish",false);
        new AlertDialog.Builder(this).setTitle(t("Repeat weekly menu")).setMessage(t("Save draft")+" · "+target.getText()).setNegativeButton(t("Cancel"),null)
          .setPositiveButton(t("Confirm"),(dialog,which)->request(()->api.post("/api/mother/menu/repeat-week",body),result->{mother();info(result.optString("message"));})).show();
      });
      button("Back",this::mother);
    });
  }

  private void orderFeedback(JSONObject order){
    page("Share feedback");
    label(order.optString("orderNumber"),17,true);
    String[] scores={"—","1","2","3","4","5"};
    Spinner food=choice("Food rating",scores),delivery=choice("Delivery rating",scores);
    EditText foodComment=field("Food feedback","",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE);
    EditText deliveryComment=field("Delivery feedback","",InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_FLAG_MULTI_LINE);
    foodComment.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(1000)});
    deliveryComment.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(1000)});
    button("Save feedback",()->{
      if(food.getSelectedItemPosition()==0||delivery.getSelectedItemPosition()==0){info("Give food and delivery a score from 1 to 5.");return;}
      JSONObject body=j("mealScore",food.getSelectedItemPosition(),"deliveryScore",delivery.getSelectedItemPosition(),"foodComment",foodComment.getText().toString(),"deliveryComment",deliveryComment.getText().toString());
      request(()->api.post("/api/customer/orders/"+Uri.encode(order.optString("id"))+"/feedback",body),data->{orders();info(data.optString("message"));});
    });button("Back",this::orders);
  }

  private void partnerFeedback(){
    page("Customer feedback");
    request(()->api.get("/api/partner/feedback"),data->{
      JSONArray rows=data.optJSONArray("rows");
      if(rows==null||rows.length()==0)label("Customer feedback will appear after completed orders are rated.",16,false);
      for(int i=0;rows!=null&&i<rows.length();i++){
        JSONObject row=rows.getJSONObject(i);divider();label(row.optString("meals")+" · ★ "+row.optInt("score")+"/5",17,true);
        label(inboxTime(row.optString("createdAt")),15,false);if(!row.isNull("comment"))label(row.optString("comment"),16,false);
      }
      button("Back",this::home);
    });
  }

  private void riderFavourites(int pageNumber){
    page("Private favourites");
    label("Only you can see your favourites. They do not change delivery assignment.",16,false);
    request(()->api.get("/api/delivery/favourites?page="+pageNumber),data->{
      JSONArray rows=data.optJSONArray("history");
      if(rows==null||rows.length()==0)label("No completed deliveries yet",16,false);
      for(int i=0;rows!=null&&i<rows.length();i++){
        JSONObject row=rows.getJSONObject(i);divider();label(row.optString("kitchen"),18,true);label(row.optString("meals")+" · "+inboxTime(row.optString("date")),15,false);
        Set<String> saved=new HashSet<>();JSONArray flags=row.optJSONArray("favorites");for(int n=0;flags!=null&&n<flags.length();n++)saved.add(flags.optString(n));
        String[] kinds={"KITCHEN","CUSTOMER","ORDER"},labels={"Kitchen","Past customer","Delivery"};
        for(int n=0;n<kinds.length;n++){String kind=kinds[n];boolean selected=saved.contains(kind);
          button((selected?"♥ ":"♡ ")+t(labels[n]),()->request(()->api.post("/api/delivery/favourites",j("deliveryId",row.optString("deliveryId"),"kind",kind,"favorite",!selected)),result->riderFavourites(pageNumber)));
        }
      }
      if(pageNumber>1)button("Previous",()->riderFavourites(pageNumber-1));
      if(pageNumber<data.optInt("pages",1))button("Next",()->riderFavourites(pageNumber+1));
      button("Back",this::courier);
    });
  }

  private void savedDishes(){
    page("Reuse a saved dish");
    request(()->api.get("/api/mother/menu/repeat"),data->{
      JSONArray dishes=data.optJSONArray("meals");
      if(dishes==null||dishes.length()==0)label("No published meals yet",16,false);
      for(int i=0;dishes!=null&&i<dishes.length();i++){
        JSONObject dish=dishes.getJSONObject(i);
        button(dish.optString("name")+" · "+money(dish.optDouble("price"))+" · "+t(dish.optBoolean("oneTimeOnly")?"Order food":"Meal plans"),()->scheduleDish(dish));
      }
      button("Back",this::mother);
    });
  }

  private void scheduleDish(JSONObject dish){
    page("Schedule saved dish");
    label(dish.optString("name")+" · "+money(dish.optDouble("price")),20,true);
    EditText start=field("First serving date",PracticeStore.date(1),InputType.TYPE_CLASS_DATETIME);
    start.setFocusable(false);
    start.setOnClickListener(v->{
      Calendar now=Calendar.getInstance(TimeZone.getTimeZone("Asia/Kolkata"));
      new DatePickerDialog(this,(picker,y,m,d)->start.setText(String.format(Locale.US,"%04d-%02d-%02d",y,m+1,d)),
        now.get(Calendar.YEAR),now.get(Calendar.MONTH),now.get(Calendar.DAY_OF_MONTH)).show();
    });
    Spinner days=choice("Number of days",dish.optBoolean("oneTimeOnly")?new String[]{"1","2","3","4","5","6","7"}:new String[]{"3","5","7","1","2","4","6"});
    if(!dish.optBoolean("oneTimeOnly"))label("Publish at least three different dates in the same meal period to show a subscription.",15,false);
    EditText stock=field("Servings per day",String.valueOf(Math.max(1,dish.optInt("servings",10))),InputType.TYPE_CLASS_NUMBER);
    String[] slots={"BREAKFAST","LUNCH","DINNER"};
    Spinner slot=choice("Meal period",new String[]{t("Breakfast"),t("Lunch"),t("Light dinner")});
    slot.setSelection(Math.max(0,Arrays.asList(slots).indexOf(dish.optString("mealPeriod","LUNCH"))));
    EditText time=field("Delivery time",dish.optString("deliveryTime","12:30"),InputType.TYPE_CLASS_DATETIME);
    time.setFocusable(false);
    time.setOnClickListener(v->new TimePickerDialog(this,(picker,h,m)->time.setText(String.format(Locale.US,"%02d:%02d",h,m)),
        new int[]{8,12,19}[slot.getSelectedItemPosition()],30,true).show());
    button("Schedule saved dish",()->{
      int n;
      try{n=Integer.parseInt(stock.getText().toString());}catch(NumberFormatException ex){n=0;}
      if(n<1||n>200){stock.setError("1–200");return;}
      JSONObject payload=j("mealId",dish.optString("id"),"start",start.getText().toString(),"days",Integer.parseInt(days.getSelectedItem().toString()),
        "servings",n,"mealPeriod",slots[slot.getSelectedItemPosition()],"deliveryTime",time.getText().toString());
      request(()->api.post("/api/mother/menu/repeat",payload),result->{mother();info(result.optString("message",t("Scheduled meals")));});
    });
    button("Back",this::savedDishes);
  }

  private void mealEditor(boolean special) {
    page(special ? "One-day special" : "Add a meal");
    EditText name = field("Meal name", "", InputType.TYPE_CLASS_TEXT),
        description =
            field("Description, ingredients and allergens", "", InputType.TYPE_CLASS_TEXT);
    Spinner type =
        choice(
            "Meal type",
            new String[] {
              "Vegetarian meal",
              "Egg meal",
              "Paneer meal",
              "Chicken meal",
              "Desi chicken meal",
              "Mutton meal",
              "Mushroom meal",
              "Seafood meal"
            });
    LinearLayout hints=new LinearLayout(this);
    hints.setOrientation(LinearLayout.VERTICAL);
    body.addView(hints,body.indexOfChild(name)+1);
    mealHints(name,description,type,hints);
    EditText price = field("Price", "69", InputType.TYPE_CLASS_NUMBER),
        servings = field("Servings", "10", InputType.TYPE_CLASS_NUMBER),
        date = field("Serving date", PracticeStore.date(1), InputType.TYPE_CLASS_DATETIME),
        time = field("Delivery time", "12:30", InputType.TYPE_CLASS_DATETIME);
    date.setFocusable(false);
    date.setOnClickListener(
        v -> {
          Calendar now = Calendar.getInstance();
          DatePickerDialog picker =
              new DatePickerDialog(
                  this,
                  (a, y, m, day) ->
                      date.setText(String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, day)),
                  now.get(Calendar.YEAR),
                  now.get(Calendar.MONTH),
                  now.get(Calendar.DAY_OF_MONTH));
          now.set(Calendar.HOUR_OF_DAY, 0);
          now.set(Calendar.MINUTE, 0);
          now.set(Calendar.SECOND, 0);
          now.set(Calendar.MILLISECOND, 0);
          picker.getDatePicker().setMinDate(now.getTimeInMillis());
          picker.show();
        });
    time.setFocusable(false);
    time.setOnClickListener(
        v ->
            new TimePickerDialog(
                    this,
                    (a, h, m) -> time.setText(String.format(Locale.US, "%02d:%02d", h, m)),
                    12,
                    30,
                    true)
                .show());
    type.setOnItemSelectedListener(
        new android.widget.AdapterView.OnItemSelectedListener() {
          public void onNothingSelected(android.widget.AdapterView<?> p) {}

          public void onItemSelected(
              android.widget.AdapterView<?> p, View v, int position, long id) {
            int minimum = new int[] {69, 79, 89, 99, 120, 150, 69, 89}[position];
            try {
              if (!special && Double.parseDouble(price.getText().toString()) < minimum)
                price.setText(String.valueOf(minimum));
            } catch (Exception e) {
              price.setText(String.valueOf(minimum));
            }
          }
        });
    button(
        "Save meal",
        () -> {
          try {
            request(
                () ->
                    api.post(
                        "/api/mother/menu",
                        j(
                            "name",
                            name.getText().toString(),
                            "description",
                            description.getText().toString(),
                            "tier",
                            new String[] {
                                  "BASE",
                                  "EGG",
                                  "CHEESE",
                                  "CHICKEN",
                                  "DESI_CHICKEN",
                                  "MUTTON",
                                  "MUSHROOM",
                                  "SEAFOOD"
                                }
                                [type.getSelectedItemPosition()],
                            "price",
                            Double.valueOf(price.getText().toString()),
                            "servings",
                            Integer.valueOf(servings.getText().toString()),
                            "serviceDate",
                            date.getText().toString(),
                            "deliveryTime",
                            time.getText().toString(),
                            "mealPeriod",
                            Integer.parseInt(time.getText().toString().split(":")[0]) < 11
                                ? "BREAKFAST"
                                : Integer.parseInt(time.getText().toString().split(":")[0]) < 17
                                    ? "LUNCH"
                                    : "DINNER",
                            "oneTimeOnly",
                            special,
                            "components",
                            new JSONArray())),
                d -> mother());
          } catch (Exception e) {
            info("Check the meal details.");
          }
        });
    button("Pricing & delivery fees",()->new AlertDialog.Builder(this).setTitle(t("Pricing & delivery fees"))
        .setMessage(t("Price per serving · Delivery shown at checkout")).setPositiveButton(android.R.string.ok,null).show());
  }

  private void motherProduct() {
    page("Add homemade product");
    EditText name = field("Product name", "", InputType.TYPE_CLASS_TEXT),
        desc = field("Description", "", InputType.TYPE_CLASS_TEXT),
        unit = field("Pack or unit", "500 g pack", InputType.TYPE_CLASS_TEXT),
        price = field("Price", "80", InputType.TYPE_CLASS_NUMBER),
        stock = field("Units available", "10", InputType.TYPE_CLASS_NUMBER),
        ingredients = field("Ingredients", "", InputType.TYPE_CLASS_TEXT),
        allergens = field("Allergens", "", InputType.TYPE_CLASS_TEXT),
        storage = field("Storage instructions", "Keep dry and sealed", InputType.TYPE_CLASS_TEXT);
    Spinner category = choice("Category", new String[] {"Sattu", "Sweets", "Pickles", "Other"});
    Spinner diet = choice("Food type", new String[] {"Vegetarian", "Vegan", "Non-vegetarian"});
    button(
        "Save product",
        () ->
            request(
                () ->
                    api.post(
                        "/api/mother/products",
                        j(
                            "name",
                            name.getText().toString(),
                            "description",
                            desc.getText().toString(),
                            "unitLabel",
                            unit.getText().toString(),
                            "price",
                            Double.valueOf(price.getText().toString()),
                            "stock",
                            Integer.valueOf(stock.getText().toString()),
                            "ingredients",
                            ingredients.getText().toString(),
                            "allergens",
                            allergens.getText().toString(),
                            "storage",
                            storage.getText().toString(),
                            "category",
                            new String[] {"SATTU", "SWEETS", "PICKLES", "OTHER"}
                                [category.getSelectedItemPosition()],
                            "diet",
                            new String[] {"VEGETARIAN", "VEGAN", "NON_VEGETARIAN"}
                                [diet.getSelectedItemPosition()],
                            "minQuantity",
                            1,
                            "mode",
                            "MADE_TO_ORDER",
                            "prepMinutes",
                            60,
                            "shelfLifeHours",
                            24,
                            "readyUntil",
                            null,
                            "active",
                            true)),
                d -> mother()));
  }

  private void courier() {
    page("Paustik ASAP Delivery");
    button("ASAP food and small items", this::asapParcels);
    button("ScooFoo school deliveries", this::riderSchool);
    riderHandler.post(riderPoll);
    addArtwork(body, R.drawable.paustik_delivery, 128);
    button("How local delivery works", () -> deliveryInformation());
    button("Refresh deliveries", () -> courier());
    button("Service area", () -> courierArea());
    label("One-time and subscription meals", 21, true);
    request(
        () -> api.get("/api/delivery/jobs"),
        d -> {
          JSONObject area = d.optJSONObject("area");
          if (area != null)
            label(
                (area.optBoolean("online") ? t("Online") : t("Offline"))
                    + " · "
                    + area.optString("city")
                    + " · "
                    + area.optInt("radiusKm")
                    + " km",
                17,
                true);
          String[] groups = {"assigned", "planned", "available", "upcoming"};
          for (String group : groups) {
            label(
                group.equals("assigned")
                    ? "Assigned deliveries"
                    : group.equals("available") ? "Ready nearby" : "Scheduled deliveries",
                22,
                true);
            if (group.equals("assigned") && area != null) {
              button(
                  area.optBoolean("online") ? "Go offline" : "Go online",
                  () ->
                      request(
                          () ->
                              api.post(
                                  "/api/delivery/availability",
                                  area.optBoolean("online")
                                      ? j("isAvailable", false)
                                      : j(
                                          "isAvailable",
                                          true,
                                          "useSavedPin",
                                          true,
                                          "radiusKm",
                                          25,
                                          "mealCapacity",
                                          d.optJSONObject("capacity").optInt("mealCapacity", 6),
                                          "consent",
                                          true)),
                          r -> courier()));
            }
            JSONArray rows = d.optJSONArray(group);
            if (rows == null || rows.length() == 0) label("No deliveries here yet.", 15, false);
            for (int i = 0; rows != null && i < rows.length(); i++) {
              JSONObject job = rows.getJSONObject(i);
              divider();
              label(job.optString("orderNumber") + " · " + job.optString("service", "Meal delivery"), 18, true);
              label(job.optString("pickup") + " → " + job.optString("dropoff"), 15, false);
              label(
                  t("Scheduled for") + ": " + displaySchedule(job.optString("scheduledFor")),
                  14,
                  false);
              if (group.equals("upcoming"))
                label("Available to accept after the kitchen marks the food ready.", 14, false);
              label(
                  t("Estimated earnings") + ": " + money(job.optDouble("estimatedPay")), 16, true);
              String id = job.optString("deliveryId"), status = job.optString("deliveryStatus");
              if (group.equals("available")) {
                button(
                    "Accept delivery",
                    () ->
                        request(
                            () -> api.post("/api/delivery/jobs", j("deliveryId", id,"expectedPaise",Math.round(job.optDouble("estimatedPay")*100))),
                            r -> courier()));
                button(
                    "Decline offer",
                    () ->
                        request(
                            () ->
                                api.post(
                                    "/api/delivery/offers/decline",
                                    j("orderId", job.optString("orderId"))),
                            r -> courier()));
              } else if (group.equals("planned")) {
                if (job.optString("orderStatus").equals("READY_FOR_PICKUP")) button("Accept delivery", () -> request(() -> api.post("/api/delivery/jobs", j("deliveryId",id,"expectedPaise",Math.round(job.optDouble("estimatedPay")*100))), r -> courier()));
                button("Release this delivery", () -> releaseCourierJob(job));
              } else if (group.equals("assigned")) {
                if (!status.equals("ASSIGNED")) button(status.equals("PICKED_UP")||status.equals("OUT_FOR_DELIVERY")?"Ask support for handover help":"Release this delivery", () -> releaseCourierJob(job));
                String next =
                    status.equals("ACCEPTED")
                        ? "GOING_TO_PICKUP"
                        : status.equals("GOING_TO_PICKUP")
                            ? "PICKED_UP"
                            : status.equals("PICKED_UP")
                                ? "OUT_FOR_DELIVERY"
                                : status.equals("OUT_FOR_DELIVERY") ? "DELIVERED" : "";
                if (!next.isEmpty())
                  button(
                      next.equals("GOING_TO_PICKUP")
                          ? "Go to pickup"
                          : next.equals("PICKED_UP")
                              ? "Confirm pickup"
                              : next.equals("OUT_FOR_DELIVERY")
                                  ? "Start delivery"
                                  : "Confirm delivery",
                      () -> courierStep(id, next));
              }
            }
          }
          JSONArray declined=d.optJSONArray("declined");
          for(int i=0;declined!=null&&i<declined.length();i++){
            JSONObject offer=declined.getJSONObject(i);if(!offer.optBoolean("available"))continue;
            button("Reopen delivery offer",()->request(()->api.post("/api/delivery/offers/decline",j("orderId",offer.optString("orderId"),"reopen",true)),result->courier()));
          }
          button("Private favourites",()->riderFavourites(1));
          button("Customer feedback",this::partnerFeedback);
        });
  }

  private void releaseCourierJob(JSONObject job) {
    String[] reasons={"VEHICLE_BREAKDOWN","EMERGENCY","DISTANCE","INCORRECT_ADDRESS","KITCHEN_DELAY","CUSTOMER_UNAVAILABLE","ACCEPTED_BY_MISTAKE","OTHER"};
    String[] labels={"Vehicle breakdown","Emergency","Distance or route problem","Incorrect address","Kitchen delay","Customer unavailable","Accepted by mistake","Other reason"};
    for(int i=0;i<labels.length;i++)labels[i]=t(labels[i]);
    new AlertDialog.Builder(this).setTitle(t("Choose a reason")).setItems(labels,(dialog,index)->{
      EditText note=new EditText(this);note.setHint(t("Details"));note.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(240)});
      AlertDialog confirm=new AlertDialog.Builder(this).setTitle(t("Cannot complete this delivery?"))
          .setMessage(t("Before pickup, only your assignment is released. After pickup or for arranged bulk jobs, support must confirm a safe handover. The customer order and payment stay unchanged."))
          .setView(note).setPositiveButton(t("Confirm"),null).setNegativeButton(t("Cancel"),null).create();
      confirm.setOnShowListener(ignored->confirm.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
        String text=note.getText().toString().trim();
        if(index==7&&text.length()<10){note.setError(t("Add at least 10 characters for Other."));return;}
        confirm.dismiss();
        request(()->api.post("/api/delivery/jobs/"+Uri.encode(job.optString("deliveryId"))+"/release",j("reason",reasons[index],"note",text)),result->{
          courier();
          new AlertDialog.Builder(this).setTitle(t(result.optBoolean("released")?"Delivery released":"Handover help requested"))
              .setMessage(t(result.optBoolean("released")?"Your route is updated. The customer order and payment are unchanged.":"Contact support. Keep this delivery until the team confirms a handover or replacement."))
              .setPositiveButton(t("OK"),null).show();
        });
      }));confirm.show();
    }).show();
  }

  private void stopRiderAlert() {
    riderHandler.removeCallbacks(riderPoll);
    riderHandler.removeCallbacks(riderRing);
    if (riderOfferDialog != null) riderOfferDialog.dismiss();
    if (offerTone != null) {
      offerTone.release();
      offerTone = null;
    }
  }

  private void pollRiderOffer() {
    riderHandler.removeCallbacks(riderPoll);
    if (!"Paustik ASAP Delivery".equals(screen) || !role().equals("DELIVERY_AGENT") || isFinishing()) return;
    riderHandler.postDelayed(riderPoll, 8000);
    if (busy || riderPolling) return;
    riderPolling = true;
    worker.execute(() -> {
      try {
        JSONObject local;
        try { local = api.get("/api/asap"); }
        catch (Exception e) { local = new JSONObject(); }
        JSONArray parcels = local.optJSONArray("available");
        if (parcels != null && parcels.length() > 0) {
          JSONObject offer = parcels.getJSONObject(0);
          runOnUiThread(() -> offerPopup(offer, "asap"));
        } else {
          JSONObject meals = api.get("/api/delivery/jobs");
          JSONArray offers = meals.optJSONArray("available");
          JSONObject area = meals.optJSONObject("area");
          if (offers != null && offers.length() > 0 && area != null && area.optBoolean("online")
              && area.optBoolean("pickupsOpen", true)) {
            JSONObject offer = offers.getJSONObject(0);
            runOnUiThread(() -> offerPopup(offer, "meal"));
          } else {
            JSONArray schools = api.get("/api/scoofoo").optJSONArray("bookings");
            if (schools != null) for (int i = 0; i < schools.length(); i++) {
              JSONObject school = schools.getJSONObject(i);
              String status = school.optString("status");
              if (school.isNull("courierAcceptedAt") && ("CONFIRMED".equals(status) || "READY".equals(status))) {
                runOnUiThread(() -> offerPopup(school, "school"));
                break;
              }
            }
          }
        }
      } catch (Exception ignored) {
        // The manual refresh button surfaces API errors.
      } finally {
        runOnUiThread(() -> riderPolling = false);
      }
    });
  }

  private void offerPopup(JSONObject offer, String source) {
    if (!"Paustik ASAP Delivery".equals(screen) || !hasWindowFocus() || isFinishing()
        || riderOfferDialog != null) return;
    boolean parcel = "asap".equals(source), school = "school".equals(source);
    String pickup = school ? "Home pickup · exact address after acceptance" : offer.optString("pickup");
    String dropoff = school ? offer.optString("schoolName") : offer.optString("dropoff");
    String pay = school ? "School route · payout handled by operations"
        : money(offer.optDouble(parcel ? "payoutRupees" : "estimatedPay"))
            + (parcel ? " · cash at pickup" : " estimated");
    riderOfferDialog = new AlertDialog.Builder(this)
        .setTitle(school ? "SCOFOO school pickup" : parcel ? "New ASAP package" : offer.optString("service", "Meal delivery"))
        .setMessage(pickup + "\n→ " + dropoff + "\n" + pay)
        .setPositiveButton("Accept", (dialog, which) -> respondToRiderOffer(offer, source, true))
        .setNegativeButton("Decline", (dialog, which) -> respondToRiderOffer(offer, source, false))
        .setCancelable(false).create();
    riderOfferDialog.setOnDismissListener(dialog -> {
      riderHandler.removeCallbacks(riderRing);
      if (offerTone != null) offerTone.stopTone();
      riderOfferDialog = null;
    });
    riderOfferDialog.show();
    riderHandler.post(riderRing);
    AlertDialog displayed = riderOfferDialog;
    long deadline = System.currentTimeMillis() + 120000;
    if (parcel || school) {
      try { deadline = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSXXX", Locale.US)
          .parse(offer.getString(parcel ? "offerEndsAt" : "pickupDeadline")).getTime(); }
      catch (Exception ignored) { }
    }
    riderHandler.postDelayed(() -> { if (riderOfferDialog == displayed) displayed.dismiss(); },
        Math.max(0, deadline - System.currentTimeMillis()));
  }

  private void respondToRiderOffer(JSONObject row, String source, boolean accept) {
    String action = accept ? "accept" : "decline";
    if ("asap".equals(source)) {
      request(() -> api.post("/api/asap", j("action", action, "id", row.optString("id"),
          "version", row.optInt("version"))), data -> { if (accept) asapParcels(); else courier(); });
    } else if ("school".equals(source)) {
      request(() -> api.post("/api/scoofoo", j("action", action, "bookingId", row.optString("id"))),
          data -> riderSchool());
    } else if (accept) {
      request(() -> api.post("/api/delivery/jobs", j("deliveryId", row.optString("deliveryId"),"expectedPaise",Math.round(row.optDouble("estimatedPay")*100))), data -> courier());
    } else {
      request(() -> api.post("/api/delivery/offers/decline", j("orderId", row.optString("orderId"))), data -> courier());
    }
  }

  private void asapParcels() {
    page("ASAP food and small items");
    button("Back to deliveries", this::courier);
    button("Refresh offers", this::asapParcels);
    request(() -> api.get("/api/asap"), data -> {
      for (String group : new String[]{"assigned", "available"}) {
        label(group.equals("assigned") ? "Your ASAP deliveries" : "New ASAP offers", 20, true);
        JSONArray rows = data.optJSONArray(group);
        if (rows == null || rows.length() == 0) label("No deliveries here yet.", 15, false);
        for (int i = 0; rows != null && i < rows.length(); i++) {
          JSONObject row = rows.getJSONObject(i);
          divider();
          label(row.optString("pickup") + " → " + row.optString("dropoff"), 17, true);
          label(money(row.optDouble("payoutRupees")) + " · cash at pickup", 17, true);
          label(String.format(Locale.US, "%.1f km straight line", row.optInt("distanceMeters") / 1000.0), 14, false);
          if (group.equals("available")) {
            button("Accept delivery", () -> respondToRiderOffer(row, "asap", true));
            button("Decline", () -> respondToRiderOffer(row, "asap", false));
          } else {
            button("Pickup directions", () -> openRiderMap(row.optString("pickupNavigation")));
            button("Drop-off directions", () -> openRiderMap(row.optString("dropoffNavigation")));
            boolean pickup = row.optString("status").equals("ACCEPTED");
            button(pickup ? "Confirm pickup" : "Confirm drop-off", () -> riderHandover(
                pickup ? "Sender’s pickup code" : "Recipient’s drop-off code",
                code -> api.post("/api/asap", j("action", pickup ? "pickup" : "deliver",
                    "id", row.optString("id"), "version", row.optInt("version"), "otp", code)),
                this::asapParcels));
          }
        }
      }
    });
  }

  private void openRiderMap(String url) {
    if (!url.startsWith("https://www.google.com/maps/")) return;
    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
    catch (ActivityNotFoundException e) { info("Open the address in your maps app."); }
  }

  interface RiderHandover { JSONObject send(String code) throws Exception; }

  private void riderHandover(String title, RiderHandover action, Runnable refresh) {
    EditText input = new EditText(this);
    input.setInputType(InputType.TYPE_CLASS_NUMBER);
    new AlertDialog.Builder(this).setTitle(title).setView(input)
        .setNegativeButton("Back", null).setPositiveButton("Confirm", (dialog, which) -> {
          String code = input.getText().toString();
          if (!code.matches("[0-9]{6}")) { info("Enter the six-digit handover code."); return; }
          request(() -> action.send(code), data -> refresh.run());
        }).show();
  }

  private void riderSchool() {
    page("ScooFoo school deliveries");
    button("Back to deliveries", this::courier);
    button("Refresh school deliveries", this::riderSchool);
    request(() -> api.get("/api/scoofoo"), data -> {
      JSONArray rows = data.optJSONArray("bookings");
      if (rows == null || rows.length() == 0) label("No school deliveries assigned.", 15, false);
      for (int i = 0; rows != null && i < rows.length(); i++) {
        JSONObject row = rows.getJSONObject(i);
        String status = row.optString("status"), id = row.optString("id");
        divider();
        label(row.optString("reference") + " · " + row.optString("schoolName"), 19, true);
        label(row.optString("serviceDate") + " · " + status.replace('_', ' '), 15, false);
        JSONObject pickup = row.optJSONObject("pickupSnapshot"), school = row.optJSONObject("schoolSnapshot");
        if (pickup != null) label("Pickup · " + pickup.optString("address"), 15, false);
        if (school != null) label("Reception · " + school.optString("address"), 15, false);
        if (("CONFIRMED".equals(status) || "READY".equals(status)) && row.isNull("courierAcceptedAt")) {
          button("Accept school pickup", () -> respondToRiderOffer(row, "school", true));
          button("Decline school pickup", () -> respondToRiderOffer(row, "school", false));
        } else if ("READY".equals(status)) {
          button("Confirm home pickup", () -> riderHandover("Parent’s pickup code",
              code -> api.post("/api/scoofoo", j("action", "pickup", "bookingId", id, "otp", code)), this::riderSchool));
        } else if ("PICKED_UP".equals(status)) {
          button("At school reception", () -> request(
              () -> api.post("/api/scoofoo", j("action", "arrive", "bookingId", id)), d -> riderSchool()));
        }
      }
    });
  }

  private void courierStep(String id, String next) {
    if (next.equals("PICKED_UP") || next.equals("DELIVERED")) {
      EditText code = new EditText(this);
      code.setInputType(InputType.TYPE_CLASS_NUMBER);
      code.setHint(t("6-digit handover code"));
      new AlertDialog.Builder(this)
          .setTitle(t(next.equals("PICKED_UP") ? "Kitchen pickup code" : "Customer delivery code"))
          .setView(code)
          .setNegativeButton(t("Cancel"), null)
          .setPositiveButton(
              t("Verify code"),
              (a, w) ->
                  request(
                      () ->
                          api.call(
                              "PATCH",
                              "/api/delivery/jobs/" + id,
                              j("status", next, "method", "OTP", "otp", code.getText().toString())),
                      r -> courier()))
          .show();
    } else
      request(
          () -> api.call("PATCH", "/api/delivery/jobs/" + id, j("status", next)), r -> courier());
  }

  private String displaySchedule(String value) {
    try {
      SimpleDateFormat input = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSSX", Locale.US);
      SimpleDateFormat output =
          new SimpleDateFormat("EEE, d MMM · h:mm a 'IST'", new Locale(language));
      output.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
      return output.format(input.parse(value));
    } catch (Exception e) {
      return value;
    }
  }

  private void pickPhoto(String orderId, String stage) {
    photoOrder = orderId;
    photoStage = stage;
    Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
    picker.addCategory(Intent.CATEGORY_OPENABLE);
    picker.setType("image/*");
    startActivityForResult(picker, 51);
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != 51
        || result != RESULT_OK
        || data == null
        || data.getData() == null
        || photoOrder == null) return;
    final Uri uri = data.getData();
    final String id = photoOrder, stage = photoStage;
    request(
        () -> {
          BitmapFactory.Options options = new BitmapFactory.Options();
          options.inJustDecodeBounds = true;
          try (InputStream in = getContentResolver().openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, options);
          }
          if (options.outWidth < 1 || options.outHeight < 1)
            throw new IOException("Choose a valid photo.");
          options.inSampleSize = 1;
          while (Math.max(options.outWidth, options.outHeight) / options.inSampleSize > 640)
            options.inSampleSize *= 2;
          options.inJustDecodeBounds = false;
          Bitmap bitmap;
          try (InputStream in = getContentResolver().openInputStream(uri)) {
            bitmap = BitmapFactory.decodeStream(in, null, options);
          }
          if (bitmap == null) throw new IOException("Choose a valid photo.");
          try {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, output);
            while (output.size() > 195000
                && Math.max(bitmap.getWidth(), bitmap.getHeight()) > 128) {
              Bitmap smaller =
                  Bitmap.createScaledBitmap(
                      bitmap,
                      Math.max(1, bitmap.getWidth() * 3 / 4),
                      Math.max(1, bitmap.getHeight() * 3 / 4),
                      true);
              bitmap.recycle();
              bitmap = smaller;
              output.reset();
              bitmap.compress(Bitmap.CompressFormat.PNG, 100, output);
            }
            if (output.size() > 195000) throw new IOException("Choose a smaller photo.");
            return api.post(
                "/api/order-photos",
                j(
                    "orderId",
                    id,
                    "stage",
                    stage,
                    "image",
                    "data:image/png;base64,"
                        + android.util.Base64.encodeToString(
                            output.toByteArray(), android.util.Base64.NO_WRAP)));
          } finally {
            bitmap.recycle();
          }
        },
        r -> {
          mother();
          info("Order photo saved.");
        });
  }

  private void courierArea() {
    request(
        () -> api.get("/api/delivery/jobs"),
        d -> {
          page("Service area");
          JSONObject area = d.optJSONObject("area"),
              pin = area == null ? null : area.optJSONObject("pin");
          EditText town =
              field("City", area == null ? "" : area.optString("city"), InputType.TYPE_CLASS_TEXT);
          latitudeInput =
              field(
                  "Latitude",
                  pin == null ? "" : pin.optString("latitude"),
                  InputType.TYPE_CLASS_NUMBER
                      | InputType.TYPE_NUMBER_FLAG_DECIMAL
                      | InputType.TYPE_NUMBER_FLAG_SIGNED);
          longitudeInput =
              field(
                  "Longitude",
                  pin == null ? "" : pin.optString("longitude"),
                  InputType.TYPE_CLASS_NUMBER
                      | InputType.TYPE_NUMBER_FLAG_DECIMAL
                      | InputType.TYPE_NUMBER_FLAG_SIGNED);
          label(
              "Pickup offers within 25 km. A normal collection batch has at most three orders.",
              14,
              false);
          button("Use current location", () -> gps());
          button(
              "Save area and go online",
              () -> {
                try {
                  JSONObject value =
                      j(
                          "isAvailable",
                          true,
                          "latitude",
                          Double.valueOf(latitudeInput.getText().toString()),
                          "longitude",
                          Double.valueOf(longitudeInput.getText().toString()),
                          "city",
                          town.getText().toString(),
                          "radiusKm",
                          25,
                          "mealCapacity",
                          d.optJSONObject("capacity").optInt("mealCapacity", 6),
                          "consent",
                          true);
                  request(() -> api.post("/api/delivery/availability", value), r -> courier());
                } catch (Exception e) {
                  info("Enter valid delivery coordinates or leave both empty.");
                }
              });
        });
  }

  private void photoCredits() {
    page("Photo credits");
    try {
      JSONObject credits = new JSONObject(assetText("photo-credits.json"));
      JSONArray photos = credits.getJSONArray("photos");
      for (int i = 0; i < photos.length(); i++) {
        JSONObject photo = photos.getJSONObject(i);
        label(
            photo.optString("file") + " · " + photo.optString("author", "Pexels contributor"),
            15,
            true);
        TextView source = label(photo.optString("source"), 13, false);
        source.setAutoLinkMask(android.text.util.Linkify.WEB_URLS);
        TextView license =
            label(photo.optString("license", credits.optString("license")), 13, false);
        license.setAutoLinkMask(android.text.util.Linkify.WEB_URLS);
        label(photo.optString("changes"), 12, false);
      }
    } catch (Exception e) {
      error(e);
    }
  }

  private void help() {
    page("Privacy & support");
    addArtwork(body, R.drawable.paustik_delivery, 128);
    button("Photo credits", () -> photoCredits());
    label(
        "Paustik connects customers with local Mother Kitchens. Availability depends on published"
            + " menus and local delivery coverage.",
        16,
        false);
    label(
        "Offline practice stays on this device. Signed-in Test payments use Razorpay Test Mode and Paustik's server. No real money or food delivery.",
        16,
        false);
    label(
        "Your account, saved address and real orders are handled by Paustik. Passwords are not"
            + " saved in the app. Session access is encrypted using Android Keystore.",
        15,
        false);
    label(
        "Location is requested only when you choose to save a delivery pin. The app does not"
            + " collect background location.",
        15,
        false);
    label(
        "Razorpay handles payment details. The app confirms payment with Paustik's server before"
            + " showing it as paid.",
        15,
        false);
    button(
        "Email support",
        () -> {
          Intent email =
              new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:paustikdelivery@gmail.com"));
          try {
            startActivity(email);
          } catch (Exception e) {
            info("Email paustikdelivery@gmail.com for help.");
          }
        });
    label("Refund & Cancellation Policy", 20, true);
    label("Real meal cancellation closes four hours before delivery and is available only before preparation. Eligible voluntary cancellations cost up to ₹5. After a two-hour delivery delay, automatic cancellation has no fee. Refunds go back to the original payment sources. Test refunds return through Razorpay Test Mode; no real money moves.", 15, false);
    TextView refundPolicy = label("Full ordering, delivery & refund policy: https://paustik.in/help#ordering-policies", 14, false);
    refundPolicy.setAutoLinkMask(android.text.util.Linkify.WEB_URLS);
    TextView policy = label("Privacy Policy: https://paustik.in/privacy", 14, false);
    policy.setAutoLinkMask(android.text.util.Linkify.WEB_URLS);
    label("Paustik " + BuildConfig.VERSION_NAME, 13, false);
  }
}
