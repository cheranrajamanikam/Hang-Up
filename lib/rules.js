/**
 * Deterministic Indian scam signal rules and fallback analyzer.
 * Rules may raise risk scores or supply fallback analysis when AI is unavailable,
 * but every quote returned MUST be an exact substring found in the user input.
 */

import {
  CRITICAL_INTERVENTION_THRESHOLD,
  FEATURES,
  PIPELINE_STAGES,
  SUSPICIOUS_THRESHOLD,
} from "./config.js";

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "cutt.ly",
  "is.gd",
  "rb.gy",
  "shorturl.at",
  "goo.gl",
  "ow.ly",
  "tiny.cc",
]);

const ODD_TLDS = new Set([
  "xyz",
  "top",
  "tk",
  "ml",
  "ga",
  "cf",
  "gq",
  "buzz",
  "click",
  "icu",
  "vip",
  "club",
  "info",
  "online",
  "site",
  "work",
  "cam",
  "loan",
]);

const BRAND_TOKENS = [
  "sbi",
  "hdfc",
  "icici",
  "axis",
  "kotak",
  "pnb",
  "paytm",
  "phonepe",
  "gpay",
  "uidai",
  "aadhaar",
  "aadhar",
  "incometax",
  "trai",
  "rbi",
  "epfo",
  "parivahan",
  "cybercrime",
  "sancharsaathi",
  "indiapost",
  "fedex",
  "dhl",
  "bluedart",
];

const OFFICIAL_DOMAINS = new Set([
  "sbi.co.in",
  "onlinesbi.sbi",
  "hdfcbank.com",
  "icicibank.com",
  "axisbank.com",
  "kotak.com",
  "pnbindia.in",
  "paytm.com",
  "phonepe.com",
  "uidai.gov.in",
  "incometax.gov.in",
  "trai.gov.in",
  "rbi.org.in",
  "epfindia.gov.in",
  "parivahan.gov.in",
  "cybercrime.gov.in",
  "sancharsaathi.gov.in",
  "indiapost.gov.in",
  "fedex.com",
  "dhl.com",
  "bluedart.com",
]);

/**
 * Heuristic link extractor and safety signal checker (rules-only, not a safety guarantee).
 */
export function inspectLinks(rawText) {
  if (!FEATURES.LINK_CHECKER || typeof rawText !== "string" || !rawText.trim()) {
    return [];
  }

  const urlRegex =
    /(?:https?:\/\/[^\s<>"')]+|\b(?:bit\.ly|tinyurl\.com|t\.co|cutt\.ly|is\.gd|rb\.gy|shorturl\.at|goo\.gl|ow\.ly)\/[^\s<>"')]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:xyz|top|tk|ml|ga|cf|gq|buzz|click|icu|vip|club|info|online|site)\b(?:\/[^\s<>"')]*)?)/gi;

  const rawMatches = rawText.match(urlRegex) || [];
  const seen = new Set();
  const results = [];

  for (const raw of rawMatches) {
    const cleaned = raw.replace(/[.,!?;:)'"]+$/, "");
    if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
    seen.add(cleaned.toLowerCase());

    const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `http://${cleaned}`;
    let parsed;
    try {
      parsed = new URL(withScheme);
    } catch {
      continue;
    }

    const host = parsed.hostname.toLowerCase();
    const tld = host.split(".").pop() || "";
    const flags = [];

    if (SHORTENER_HOSTS.has(host)) {
      flags.push("Link shortener hides destination");
    }

    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
      flags.push("Uses raw IP address instead of domain");
    }

    if (host.includes("xn--")) {
      flags.push("Contains punycode (lookalike characters)");
    }

    if (ODD_TLDS.has(tld)) {
      flags.push(`Unusual domain ending (.${tld})`);
    }

    const isOfficial =
      OFFICIAL_DOMAINS.has(host) || host.endsWith(".gov.in") || host.endsWith(".nic.in");
    if (!isOfficial && BRAND_TOKENS.some((tok) => host.includes(tok))) {
      flags.push("Lookalike bank or government name in domain");
    }

    if (
      /^http:\/\//i.test(cleaned) &&
      /(login|kyc|verify|update|bank|pay|account|auth|otp|pan|aadhaar)/i.test(cleaned)
    ) {
      flags.push("Uses insecure http:// for login or KYC");
    }

    const risk =
      flags.length >= 2 ||
      flags.some(
        (f) =>
          f.includes("Lookalike") ||
          f.includes("IP address") ||
          f.includes("punycode") ||
          f.includes("insecure http://")
      )
        ? "High"
        : flags.length === 1
          ? "Medium"
          : "Low";

    results.push({
      url: cleaned,
      host,
      flags: flags.length > 0 ? flags : ["Unverified external link"],
      risk,
    });
  }

  return results.slice(0, 8);
}

const SIGNAL_RULES = [
  // Authority & Impersonation (English + Hinglish/Tamil/Hindi/Malayalam)
  {
    id: "authority_agency",
    name: "Fake official or law enforcement claim",
    stage: "authority",
    severity: "Critical",
    weight: 26,
    regex:
      /\b(cbi|police|enforcement directorate|customs|trai|rbi|narcotics|ncb|cyber\s*crime|income\s*tax|supreme\s*court|high\s*court|inspector|magistrate|constable)\b|(?:சிபிஐ|போலீஸ்|காவல்துறை|ரிசர்வ்\s*வங்கி|சுங்கத்துறை|டிராய்|सीबीआई|पुलिस|आरबीआई|ट्राई|कस्टम्स|इंस्पेक्टर|സിബിഐ|പോലീസ്|കസ്റ്റംസ്|ആർബിഐ|ട്രായ്)/i,
    why: "Scammers pretend to be agencies like CBI, Police, TRAI, or RBI to frighten you into obeying quickly.",
  },
  {
    id: "authority_courier_kyc",
    name: "Fake parcel, telecom, utility, or KYC authority",
    stage: "authority",
    severity: "High",
    weight: 20,
    regex:
      /\b(fedex|dhl|blue\s*dart|parcel|kyc|aadhaar?|pan\s*card|sim\s*block|telecom\s*department|electricity|power\s*connection|bill\s*(?:not|un)\s*updated|sbi\s*account|bank\s*manager)\b|(?:பார்சல்|கேஒய்சி|ஆதார்|पार्सल|केवाईसी|आधार|പാർസൽ|കെവൈസി|ആധാർ)/i,
    why: "Fraudsters commonly use fake seized parcels, SIM or electricity disconnection, or KYC expiry warnings to start a panic.",
  },

  // Digital Arrest & Isolation / Secrecy
  {
    id: "digital_arrest",
    name: "Fake 'digital arrest' claim",
    stage: "isolation",
    severity: "Critical",
    weight: 38,
    regex:
      /\b(digital\s*arrest|under\s*arrest|video\s*call\s*interrogation|skype\s*statement|arrest\s*ho\s*jaoge)\b|(?:டிஜிட்டல்\s*கைது|வீடியோ\s*கால்\s*விசாரணை|डिजिटल\s*अरेस्ट|ഡിജിറ്റൽ\s*അറസ്റ്റ്)/i,
    why: "'Digital arrest' does not exist in law. Police, CBI, and courts never arrest or question people over video calls.",
  },
  {
    id: "isolation_do_not_disconnect",
    name: "Pressure not to disconnect the call",
    stage: "isolation",
    severity: "Critical",
    weight: 28,
    regex:
      /\b(do\s*not\s*disconnect|don'?t\s*disconnect|do\s*not\s*hang\s*up|don'?t\s*hang\s*up|stay\s*on\s*(the\s*)?(call|line|video)|call\s*mat\s*katna|phone\s*mat\s*rakhna|line\s*par\s*raho|call\s*cut\s*pannatha|call\s*cut\s*cheyyaruthu)\b|(?:துண்டிக்காதே|கட்\s*பண்ணாதே|कॉल\s*मत\s*काटना|फोन\s*मत\s*रखना|കോൾ\s*കട്ട്\s*ചെയ്യരുത്|ഫോൺ\s*വെക്കരുത്)/i,
    why: "Keeping you trapped on the call stops you from checking with family or calling official helplines.",
  },
  {
    id: "isolation_secrecy",
    name: "Demand for secrecy",
    stage: "isolation",
    severity: "Critical",
    weight: 26,
    regex:
      /\b(don'?t\s*tell\s*(anyone|anybody|family|mummy|mom|papa|dad|wife|husband|friends?)|do\s*not\s*tell\s*(anyone|anybody|family)|keep\s*(this|it)\s*(a\s*)?secret|kisi\s*ko\s*mat\s*batana|kisiko\s*mat\s*batana|ghar\s*par\s*mat\s*batana|yarukkum\s*sollatha|aarodum\s*parayaruthu)\b|(?:யாரிடமும்\s*சொல்லாதே|யாருக்கும்\s*சொல்லாதே|किसी\s*को\s*मत\s*बताना|ആരോടും\s*പറയരുത്)/i,
    why: "Demanding secrecy is a classic tactic to isolate you from loved ones who would spot the scam immediately.",
  },

  // Fear / Accusation / Threats
  {
    id: "fear_contraband_legal",
    name: "False crime or seized parcel accusation",
    stage: "fear",
    severity: "Critical",
    weight: 24,
    regex:
      /\b(passports?\s*and\s*drugs|drugs|narcotics|money\s*laundering|seized|arrest\s*warrant|non[- ]bailable\s*warrant|fir\s*registered|verify\s*your\s*innocence|illegal\s*parcel|jail)\b|(?:போதைப்பொருள்|கைது\s*வாரண்ட்|ड्रग्स|गिरफ्तारी\s*वारंट|മയക്കുമരുന്ന്|അറസ്റ്റ്\s*വാറണ്ട്)/i,
    why: "Scammers invent frightening criminal charges like drugs, passports, or warrants so panic overrides your caution.",
  },
  {
    id: "fear_account_threat",
    name: "Account block or disconnection threat",
    stage: "fear",
    severity: "High",
    weight: 18,
    regex:
      /\b(account\s*(will\s*be\s*)?(blocked|suspended|frozen|closed)|band\s*ho\s*jayega|block\s*ho\s*jayega|aadhaar?\s*suspend|number\s*(will\s*be\s*)?(disconnected|blocked)|legal\s*action)\b|(?:கணக்கு\s*முடக்கப்படும்|வங்கி\s*கணக்கு\s*நிறுத்தப்படும்|खाता\s*बंद|ब्लॉक\s*हो\s*जाएगा|അക്കൗണ്ട്\s*ബ്ലോക്ക്)/i,
    why: "Threatening immediate account freeze or disconnection pressures people into acting without verifying with their bank.",
  },
  {
    id: "urgency_words",
    name: "Artificial time pressure",
    stage: "fear",
    severity: "Medium",
    weight: 12,
    regex:
      /\b(right\s*now|immediately|urgently|urgent|within\s*\d+\s*(min|minute|minutes|hr|hour|hours)|aaj\s*raat|turant|abhi\s*ke\s*abhi|jaldi|warna|final\s*warning|last\s*chance|udane)\b|(?:உடனடியாக|உடனே|तुरंत|अभी|ഉടൻ|ഇപ്പോൾ\s*തന്നെ)/i,
    why: "Manufactured deadlines stop you from slowing down and double-checking the claim.",
  },

  // Job Offers, Investment Groups, Courier Fees & Fake Website/Ad Scams
  {
    id: "job_offer_fee",
    name: "Job offer or paid task asking for a fee",
    stage: "authority",
    severity: "High",
    weight: 28,
    regex:
      /\b(work[- ]from[- ]home|part[- ]time\s*job|data\s*entry\s*job|selected\s*for\s*(?:a\s*)?job|prepaid\s*task|telegram\s*task|hotel\s*review\s*task|registration\s*fee|training\s*fee|joining\s*fee|laptop\s*deposit|security\s*deposit)\b/i,
    why: "Legitimate employers never ask candidates to pay registration, training, security, or task fees to get hired or paid.",
  },
  {
    id: "investment_trading_group",
    name: "Investment or VIP trading group promise",
    stage: "authority",
    severity: "High",
    weight: 28,
    regex:
      /\b(vip\s*trading|stock\s*tips|guaranteed\s*(?:profit|return|returns)|double\s*(?:your\s*)?money|institutional\s*(?:ipo|trading)\s*account|crypto\s*(?:signal|profit)|whatsapp\s*(?:trading|investment)\s*group|telegram\s*(?:trading|investment))\b/i,
    why: "Scammers lure people into fake WhatsApp/Telegram trading groups, show fake profits, and demand 'tax' or 'unlock fees' to withdraw.",
  },
  {
    id: "payment_withdrawal_fee",
    name: "Upfront tax or fee required to withdraw profits",
    stage: "payment",
    severity: "Critical",
    weight: 28,
    regex:
      /\b(withdrawal\s*(?:tax|fee|charge|unlock)|tax\s*(?:before|to)\s*withdraw|unlock\s*(?:your\s*)?(?:profit|earnings|funds))\b/i,
    why: "Legitimate brokers deduct taxes through regulated channels and never demand upfront UPI transfers to unlock withdrawals.",
  },
  {
    id: "courier_parcel_fee",
    name: "Fake courier fee or customs clearance demand",
    stage: "authority",
    severity: "High",
    weight: 24,
    regex:
      /\b(customs?\s*(?:duty|clearance|fee)|redelivery\s*fee|address\s*(?:update|incomplete).*parcel|india\s*post.*(?:link|update|fee)|package\s*held\s*at\s*customs|courier\s*fee)\b/i,
    why: "Fraudsters impersonate India Post, FedEx, DHL, or Blue Dart to collect small card fees or steal card details via fake tracking links.",
  },
  {
    id: "fake_website_helpline",
    name: "Fake customer care or website refund trap",
    stage: "contact",
    severity: "High",
    weight: 22,
    regex:
      /\b(customer\s*care\s*(?:refund|helpline)|cancel(?:lation)?\s*refund\s*form|support\s*executive\s*calling|download\s*support\s*app|refund\s*qr\s*code)\b/i,
    why: "Scammers buy fake customer-care numbers in search ads and trick callers into installing remote apps or scanning QR codes for 'refunds'.",
  },
  // Relative-in-Trouble Pattern
  {
    id: "relative_emergency",
    name: "Relative-in-trouble from unknown number",
    stage: "contact",
    severity: "High",
    weight: 26,
    regex:
      /\b(phone\s*(is\s*)?(broken|lost|damaged)|friend'?s\s*number|new\s*number|had\s*an\s*accident|in\s*(the\s*)?hospital|police\s*station|i'?ll\s*explain\s*later|baad\s*mein\s*bataunga)\b/i,
    why: "Impersonating a distressed family member from a new or 'friend's' number is a common emergency scam.",
  },
  {
    id: "relative_kinship_call",
    name: "Family relationship appeal",
    stage: "contact",
    severity: "Low",
    weight: 6,
    regex: /\b(mama|mummy|papa|beta|beti|chacha|mausi|uncle|aunty|bhaiya|didi)\b/i,
    why: "Familiar family terms can be used to create instant emotional trust before asking for money.",
  },

  // Payment / Credentials / Links
  {
    id: "payment_safe_account",
    name: "Fake 'safe account' or innocence verification transfer",
    stage: "payment",
    severity: "Critical",
    weight: 34,
    regex:
      /\b(safe\s*account|rbi\s*safe\s*account|escrow\s*account|verify\s*your\s*(account|innocence)|refundable\s*security\s*deposit|processing\s*fee|verification\s*charge)\b|(?:பாதுகாப்பான\s*கணக்கு|सुरक्षित\s*खाता|सेफ\s*अकाउंट|സുരക്ഷിത\s*അക്കൗണ്ട്)/i,
    why: "No government agency or RBI ever has a 'safe account' where you transfer money to prove innocence.",
  },
  {
    id: "payment_demand",
    name: "Urgent money or UPI transfer demand",
    stage: "payment",
    severity: "Critical",
    weight: 24,
    regex:
      /\b(transfer\s*(?:rs\.?|inr|₹)?\s*[\d,]+|send\s*(?:rs\.?|inr|₹)?\s*[\d,]+|paise\s*bhejo|paise\s*transfer|bhejo|pay\s*now|upi\s*(?:id|par|to)|panam\s*anuppu|panam\s*ayakkuka)\b|(?:பணம்\s*அனுப்பு|பணம்\s*அனுப்புங்கள்|पैसे\s*भेजो|पैसे\s*ट्रांसफर|പണം\s*അയക്കൂ|പണം\s*അയയ്ക്കുക)/i,
    why: "Pressuring you to transfer funds immediately via UPI or bank transfer is the final goal of the hook.",
  },
  {
    id: "payment_credentials",
    name: "Request for OTP, PIN, CVV, or screen sharing",
    stage: "payment",
    severity: "Critical",
    weight: 30,
    regex:
      /\b(share\s*(?:your\s*)?(otp|cvv|pin|mpin|upi\s*pin)|otp\s*(?:batao|bhejo|share|send|sollu|tharu)|cvv|atm\s*pin|upi\s*pin|enter\s*(?:your\s*)?pin|anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|download\s*apk)\b|(?:ஓடிபி|பின்\s*நம்பர்|ओटीपी|पिन\s*बताओ|ഒടിപി|പിൻ\s*നമ്പർ)/i,
    why: "OTPs, PINs, CVVs, and screen-sharing apps hand full control of your bank account to the caller.",
  },
  {
    id: "payment_receive_pin",
    name: "Fake 'enter PIN or scan QR to receive money' trap",
    stage: "payment",
    severity: "Critical",
    weight: 28,
    regex:
      /(?:enter\s*(?:your\s*)?(?:upi\s*)?pin.{0,30}receive|scan\s*(?:the\s*|this\s*)?(?:refund\s*)?qr.{0,30}(?:receive|refund|code)|refund\s*qr\s*code|receive.{0,30}(?:enter\s*(?:your\s*)?pin|qr))/i,
    why: "You never need to enter a UPI PIN or scan a QR code to receive money or a refund—doing so sends money out of your account.",
  },
  {
    id: "payment_upi_id",
    name: "Personal or unfamiliar UPI handle",
    stage: "payment",
    severity: "High",
    weight: 18,
    regex:
      /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|icici|sbi)\b/i,
    why: "Scammers ask you to pay unfamiliar UPI handles so funds leave your account irreversibly.",
  },
  {
    id: "suspicious_link",
    name: "Unverified link in message",
    stage: "payment",
    severity: "High",
    weight: 18,
    regex: /(?:https?:\/\/|bit\.ly\/|tinyurl\.com\/|t\.co\/)[^\s]+/i,
    why: "Unknown links often open fake bank login pages or install malicious apps.",
  },
  {
    id: "rupee_amount",
    name: "Specific Rupee amount mentioned",
    stage: "payment",
    severity: "Medium",
    weight: 8,
    regex: /(?:(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d+)?|\b\d{4,7}\s*(?:rupees|rs|inr)\b)/i,
    why: "Demanding a specific payment amount adds pressure; however, legitimate bank alerts also state transaction amounts.",
  },
];

// Patterns typical of genuine automated bank transaction alerts or delivery OTPs
const LEGITIMATE_ALERT_RULES = [
  /\b(?:debited|credited|spent|withdrawn)\s+(?:from|to|on|in)\s+(?:a\/c|acct|account)\s*[xX*]+\d{2,4}\b/i,
  /\bif\s+not\s+done\s+by\s+you\b/i,
  /\bif\s+you\s+did\s+not\s+(?:make|authorize|do)\s+this\b/i,
  /\bcall\s+(?:the\s*)?(?:bank\s*)?(?:number|helpline)\s+(?:printed\s+)?on\s+(?:your\s*)?(?:card|debit\s*card|credit\s*card)\b/i,
  /\bnever\s+(?:share|asks?\s+for)\s+(?:your\s+)?otp\b/i,
  /\b(?:delivery|shipment|package|order|parcel)\s*otp\s*(?:is|:)\s*\d{4,6}\b/i,
  /\bshare\s*(?:this\s*)?(?:only\s*)?with\s*(?:the\s*)?delivery\s*(?:partner|agent|executive|boy)\b/i,
];

/**
 * Evaluate deterministic Indian scam rules against raw text.
 * Never fabricates quotes: every quote is the exact matched substring from `text`.
 */
export function evaluateRules(rawText) {
  const text = typeof rawText === "string" ? rawText : "";
  if (!text.trim()) {
    return {
      ruleScore: 0,
      matches: [],
      stages: [],
      isLikelyLegitAlert: false,
      isRelativeEmergency: false,
      isDigitalArrest: false,
    };
  }

  const matches = [];
  let rawScore = 0;

  for (const rule of SIGNAL_RULES) {
    const match = text.match(rule.regex);
    if (match && match[0]) {
      // Find exact substring in original text (guaranteed by String.prototype.match)
      matches.push({
        id: rule.id,
        name: rule.name,
        stage: rule.stage,
        severity: rule.severity,
        weight: rule.weight,
        quote: match[0],
        why: rule.why,
      });
      rawScore += rule.weight;
    }
  }

  // Check legitimate automated bank alert signals
  const legitMatches = LEGITIMATE_ALERT_RULES.filter((re) => re.test(text)).length;

  // Detect combined relative-emergency pattern (kinship + broken phone/accident + money/secrecy)
  const hasRelative = matches.some((m) => m.id === "relative_emergency");
  const hasKinship = matches.some((m) => m.id === "relative_kinship_call");
  const hasMoney = matches.some(
    (m) => m.id === "payment_demand" || m.id === "rupee_amount" || /\bupi\b/i.test(text)
  );
  const hasSecrecy = matches.some((m) => m.id === "isolation_secrecy");
  const isRelativeEmergency =
    (hasRelative && (hasMoney || hasSecrecy || hasKinship)) ||
    (hasKinship && hasSecrecy && hasMoney);

  if (isRelativeEmergency) {
    rawScore += 18;
  }

  const isDigitalArrest = matches.some((m) => m.id === "digital_arrest");
  const isJobOffer = matches.some((m) => m.id === "job_offer_fee");
  const isInvestment = matches.some(
    (m) => m.id === "investment_trading_group" || m.id === "payment_withdrawal_fee"
  );
  const isCourierFee = matches.some((m) => m.id === "courier_parcel_fee");
  const isFakeSite = matches.some((m) => m.id === "fake_website_helpline");

  // Check dangerous indicators that override legit alert dampening
  const hasHardScamTrigger = matches.some((m) =>
    [
      "digital_arrest",
      "isolation_do_not_disconnect",
      "isolation_secrecy",
      "payment_safe_account",
      "payment_credentials",
      "payment_receive_pin",
      "suspicious_link",
      "relative_emergency",
      "authority_agency",
      "job_offer_fee",
      "investment_trading_group",
      "payment_withdrawal_fee",
      "courier_parcel_fee",
      "fake_website_helpline",
    ].includes(m.id)
  );

  // Dampen score if this clearly looks like a normal bank SMS alert with zero scam asks
  const isLikelyLegitAlert = legitMatches >= 2 && !hasHardScamTrigger;
  if (isLikelyLegitAlert) {
    rawScore = Math.min(rawScore, 14);
  }

  // Stage diversity bonus when multiple scam stages appear together
  const stageSet = new Set(matches.map((m) => m.stage));
  if (!isLikelyLegitAlert && stageSet.size >= 3) {
    rawScore += 10;
  }
  if (!isLikelyLegitAlert && stageSet.size >= 4) {
    rawScore += 8;
  }

  // Keep stage order canonical; add "contact" whenever a scam hook is active
  if (!isLikelyLegitAlert && matches.length > 0 && rawScore >= 25) {
    stageSet.add("contact");
  }
  const stages = PIPELINE_STAGES.map((s) => s.id).filter((id) => stageSet.has(id));

  const ruleScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    ruleScore,
    matches,
    stages,
    isLikelyLegitAlert,
    isRelativeEmergency,
    isDigitalArrest,
    isJobOffer,
    isInvestment,
    isCourierFee,
    isFakeSite,
  };
}

/**
 * Predict the next likely scam script stage from the detected stages.
 */
export function inferNextStage(stageReached) {
  const reached = new Set(Array.isArray(stageReached) ? stageReached : []);
  for (const stage of PIPELINE_STAGES) {
    if (!reached.has(stage.id)) {
      return stage.predictedPrompt;
    }
  }
  return "send even more money or install remote access apps";
}

const LOCALIZED_FALLBACK_COPY = {
  "ta-IN": {
    scamInstruction: "உடனே அழைப்பைத் துண்டிக்கவும். பணம் அனுப்பவோ OTP பகிரவோ வேண்டாம்.",
    scamWhy:
      "காவல்துறை, சிபிஐ, அல்லது நீதிமன்றங்கள் வீடியோ அழைப்பில் கைது செய்யாது. 'டிஜிட்டல் கைது' என்பது சட்டத்தில் இல்லை; உடனே அழைப்பைத் துண்டிக்கவும்.",
    scamSay: "நான் அழைப்பைத் துண்டிக்கிறேன். அதிகாரப்பூர்வ கடிதம் அனுப்பவும்.",
    relativeInstruction:
      "உடனே அழைப்பைத் துண்டிக்கவும். உங்கள் உறவினரின் பழைய சேமித்த எண்ணில் அழைத்து குடும்ப ரகசிய வார்த்தையைக் கேளுங்கள்.",
    suspiciousInstruction:
      "பணம் அனுப்பவோ லிங்க் கிளிக் செய்யவோ வேண்டாம். வங்கி அல்லது குடும்பத்துடன் நேரடியாக உறுதிப்படுத்தவும்.",
    legitInstruction:
      "பதற வேண்டாம். இது நீங்கள் செய்யாத பரிவர்த்தனை என்றால், உங்கள் வங்கி அட்டையில் உள்ள எண்ணை மட்டும் அழைக்கவும்.",
    safeInstruction:
      "பெரிய மோசடி அறிகுறிகள் இல்லை, ஆனாலும் பணம் அல்லது OTP கேட்கப்பட்டால் நேரடியாக உறுதிப்படுத்தவும்.",
  },
  "hi-IN": {
    scamInstruction: "अभी फ़ोन काट दें। पैसे न भेजें और OTP या PIN न बताएं।",
    scamWhy:
      "सीबीआई, पुलिस या अदालत कभी वीडियो कॉल पर गिरफ़्तारी नहीं करते। 'डिजिटल अरेस्ट' क़ानून में नहीं है; कॉल तुरंत बंद करें।",
    scamSay: "मैं कॉल काट रहा हूँ। कृपया डाक से आधिकारिक नोटिस भेजें।",
    relativeInstruction:
      "अभी फ़ोन काट दें। अपने रिश्तेदार के पुराने सेव नंबर पर कॉल करें और परिवार का सेफ़ वर्ड पूछें।",
    suspiciousInstruction:
      "लिंक पर क्लिक न करें, OTP न दें और पैसे न भेजें। पहले बैंक या परिवार से अलग से जाँच करें।",
    legitInstruction:
      "घबराएँ नहीं। यदि यह लेन-देन आपने नहीं किया है, तो केवल अपने बैंक कार्ड पर छपे नंबर पर कॉल करें।",
    safeInstruction:
      "कोई बड़ा स्कैम संकेत नहीं मिला, फिर भी पैसे या OTP मांगने पर स्वतंत्र रूप से जाँच जरूर करें।",
  },
  "ml-IN": {
    scamInstruction: "ഉടൻ ഫോൺ കട്ട് ചെയ്യുക. പണം അയക്കുകയോ OTP പങ്കിടുകയോ ചെയ്യരുത്.",
    scamWhy:
      "സിബിഐ, പോലീസ്, അല്ലെങ്കിൽ കോടതി ഒരിക്കലും വീഡിയോ കോളിലൂടെ അറസ്റ്റ് ചെയ്യില്ല. 'ഡിജിറ്റൽ അറസ്റ്റ്' നിയമത്തിൽ ഇല്ല; കോൾ ഉടൻ കട്ട് ചെയ്യുക.",
    scamSay: "ഞാൻ കോൾ കട്ട് ചെയ്യുകയാണ്. ഔദ്യോഗിക നോട്ടീസ് തപാലിൽ അയക്കുക.",
    relativeInstruction:
      "ഉടൻ ഫോൺ കട്ട് ചെയ്യുക. ബന്ധുവിന്റെ പഴയ സേവ് ചെയ്ത നമ്പറിൽ വിളിച്ച് കുടുംബ രഹസ്യ വാക്ക് (Safe Word) ചോദിക്കുക.",
    suspiciousInstruction:
      "ലിങ്കിൽ ക്ലിക്ക് ചെയ്യുകയോ പണം അയക്കുകയോ ചെയ്യരുത്. ബാങ്കുമായോ കുടുംബവുമായോ നേരിട്ട് ഉറപ്പാക്കുക.",
    legitInstruction:
      "പരിഭ്രമിക്കരുത്. നിങ്ങൾ ചെയ്ത ഇടപാട് അല്ലെങ്കിൽ, ബാങ്ക് കാർഡിൽ അച്ചടിച്ച നമ്പറിൽ മാത്രം വിളിക്കുക.",
    safeInstruction:
      "ശക്തമായ തട്ടിപ്പ് ലക്ഷണങ്ങളൊന്നുമില്ല, എങ്കിലും പണമോ OTP-യോ ചോദിച്ചാൽ നേരിട്ട് ഉറപ്പാക്കുക.",
  },
};

/**
 * Build a complete fallback analysis purely from deterministic rules when Gemini is unavailable.
 */
export function buildRulesOnlyResult(
  rawText,
  reason = "AI service unavailable",
  languageCode = "en-IN"
) {
  const evaluation = evaluateRules(rawText);
  const {
    ruleScore,
    matches,
    stages,
    isLikelyLegitAlert,
    isRelativeEmergency,
    isDigitalArrest,
    isJobOffer,
    isInvestment,
    isCourierFee,
    isFakeSite,
  } = evaluation;

  let verdict = "NO_STRONG_SIGNS";
  if (ruleScore >= 70) {
    verdict = "SCAM_LIKELY";
  } else if (ruleScore >= SUSPICIOUS_THRESHOLD) {
    verdict = "SUSPICIOUS";
  }

  // Filter out low-weight generic rupee matches if this is a clean legit bank alert
  const displayedMatches = isLikelyLegitAlert
    ? []
    : matches.filter((m) => m.id !== "relative_kinship_call" || isRelativeEmergency);

  let scamType = "Unclear message";
  let mainInstruction = "Pause and verify through an official number before taking any action.";
  let whySimple =
    "Our basic keyword check did not find strong known scam phrases, though AI review was unavailable. Always verify urgent requests independently before sharing details or paying.";
  let sayThis =
    "I need to check with my family first. I will call back on your official number.";
  let familyAlert =
    "Please check this message I received—it asks for quick action and I want to verify if it is real before replying.";

  if (isLikelyLegitAlert) {
    verdict = "NO_STRONG_SIGNS";
    scamType = "Likely bank transaction alert";
    mainInstruction =
      "Do not panic. If you did not make this transaction, call only the customer care number printed on your bank card.";
    whySimple =
      "This message matches a standard bank transaction alert and tells you to call the number on your card. It does not ask for your OTP, PIN, or a link click.";
    sayThis =
      "No reply is needed. Open your official bank app or call the helpline printed on the back of your debit or credit card.";
    familyAlert =
      "I got a bank alert for a transaction. I am checking it directly using the number on the back of my bank card.";
  } else if (isDigitalArrest || ruleScore >= CRITICAL_INTERVENTION_THRESHOLD) {
    verdict = "SCAM_LIKELY";
    scamType = isDigitalArrest
      ? "Fake 'Digital Arrest' & Impersonation Scam"
      : isRelativeEmergency
        ? "Family Emergency Impersonation Scam"
        : "High-Risk Financial / Authority Scam";
    mainInstruction = isRelativeEmergency
      ? "Hang up now. Call your relative back on the phone number you already saved and ask them for our family safe word."
      : "Hang up now. Do not send money, share OTPs, or stay on this video call.";
    whySimple = isDigitalArrest
      ? "CBI, police, ED, customs, and courts never arrest people over video calls, and 'digital arrest' does not exist in Indian law. Asking you not to disconnect, stay secret, or pay a 'safe account' is a scam script."
      : isRelativeEmergency
        ? "Scammers pretend to be a family member with a broken phone and an urgent accident to trigger panic. Demanding instant UPI money and secrecy from family is a classic trap."
        : "This message combines urgent pressure, authority claims, secrecy, or payment demands. Real banks and government officers never demand immediate transfers or OTPs.";
    sayThis = isRelativeEmergency
      ? "Ask them for our family safe word. I am hanging up and calling your saved number directly."
      : "I do not discuss legal or bank matters on calls. Please send an official notice by post. Goodbye.";
    familyAlert = `URGENT: I may be targeted by a ${scamType}. I have stopped talking to them and have not sent money. Please call me right away to help verify.`;
  } else if (verdict === "SUSPICIOUS") {
    if (isJobOffer) {
      scamType = "Job Offer / Prepaid Task Fee Scam";
      mainInstruction =
        "Do not pay any registration, deposit, or task fee. Real employers never charge candidates to get hired.";
      whySimple =
        "This message promises a job or task payout while asking you to pay a fee or deposit first. Never pay money to earn a salary or unlock earnings.";
      sayThis =
        "I never pay registration or security fees for a job. Please do not contact me again.";
      familyAlert =
        "I got a job message asking me to pay a fee first. I have paused and did not pay.";
    } else if (isInvestment) {
      scamType = "Fake Investment / Trading Group Scam";
      mainInstruction =
        "Stop sending money and leave the group. No real trading platform guarantees daily profits or charges withdrawal taxes upfront.";
      whySimple =
        "Scam trading groups show fake profit screens and keep demanding fees or taxes to withdraw money. Only invest through SEBI-registered apps you open yourself.";
      sayThis = "I am not depositing any money or withdrawal fees. Goodbye.";
      familyAlert =
        "Someone added me to a trading/investment group asking for deposits. I am stopping now.";
    } else if (isCourierFee) {
      scamType = "Fake Courier / Customs Fee Scam";
      mainInstruction =
        "Do not click the link or pay any parcel fee. Check tracking only on the official courier website or app you open yourself.";
      whySimple =
        "Scammers send fake courier or customs fee links to steal your card details and OTPs. Real couriers do not ask for urgent card verification through random links.";
      sayThis = "I will check my parcel directly on the official courier website. Goodbye.";
      familyAlert =
        "I got a suspicious courier or customs fee message. I did not click the link or pay.";
    } else if (isFakeSite) {
      scamType = "Fake Customer Care / Website Scam";
      mainInstruction =
        "Hang up now. Search for customer care only inside the official company app or the number on your bank card.";
      whySimple =
        "Fraudsters place fake customer care numbers in search ads and ask callers to scan QR codes or install support apps for refunds. Never share screens or PINs to receive a refund.";
      sayThis = "I will contact support directly through my official app. Goodbye.";
      familyAlert =
        "I spoke to a suspicious support helpline asking for a fee or screen share. I hung up.";
    } else {
      scamType = isRelativeEmergency
        ? "Possible Relative-in-Trouble Scam"
        : "Suspicious Urgency or Account Request";
      mainInstruction = isRelativeEmergency
        ? "Do not send money yet. Call your relative on their old saved number and ask for our family safe word."
        : "Do not click links, share OTPs, or send money. Verify directly with your bank or family.";
      whySimple =
        "Several warning signs appeared, such as urgent pressure, an unfamiliar link or UPI handle, or a request for secrecy. Stop and confirm independently using a number you already trust.";
      sayThis = isRelativeEmergency
        ? "I am hanging up and calling your saved number. Ask them for our family safe word."
        : "I cannot send money or verify anything on this call. I will call back using the official number.";
      familyAlert =
        "I received a suspicious call or message asking for urgent action or money. Please help me verify it before I respond.";
    }
  }

  const confidence = isLikelyLegitAlert
    ? 68
    : displayedMatches.length >= 3
      ? 78
      : displayedMatches.length >= 1
        ? 62
        : 45;

  const local = LOCALIZED_FALLBACK_COPY[languageCode];
  if (local) {
    if (isLikelyLegitAlert) {
      mainInstruction = local.legitInstruction;
    } else if (verdict === "SCAM_LIKELY" || ruleScore >= CRITICAL_INTERVENTION_THRESHOLD) {
      mainInstruction = isRelativeEmergency ? local.relativeInstruction : local.scamInstruction;
      whySimple = local.scamWhy;
      sayThis = local.scamSay;
    } else if (verdict === "SUSPICIOUS") {
      mainInstruction = isRelativeEmergency
        ? local.relativeInstruction
        : local.suspiciousInstruction;
    } else {
      mainInstruction = local.safeInstruction;
    }
  }

  const links = inspectLinks(rawText);

  return {
    verdict,
    risk_score: ruleScore,
    confidence,
    scam_type: scamType,
    stage_reached: stages,
    predicted_next: inferNextStage(stages),
    tactics: displayedMatches.map((m) => ({
      name: m.name,
      quote: m.quote,
      why: m.why,
      severity: m.severity,
    })),
    links,
    main_instruction: mainInstruction,
    why_simple: whySimple,
    say_this: sayThis,
    family_alert: familyAlert,
    uncertainty: `Running in basic check mode (${reason}). No AI check was run, and HangUp cannot verify who someone truly is or detect voice cloning.`,
    do_not: [
      "Do not send money via UPI, bank transfer, or to any 'safe account'.",
      "Do not share OTP, ATM PIN, CVV, Aadhaar, or bank details.",
      "Do not click links or install AnyDesk, TeamViewer, or unknown APK files.",
      "Do not stay on the call or obey demands to keep it secret from family.",
    ],
    summary: {
      what_happened: scamType,
      tactics_summary:
        displayedMatches.length > 0
          ? displayedMatches.map((m) => m.name).join(", ")
          : "No strong manipulation phrases matched.",
      verdict_summary: `${verdict} (${ruleScore}/100)`,
      what_to_do: mainInstruction,
    },
    language: languageCode,
    analysis_mode: "basic check (AI unavailable)",
  };
}
