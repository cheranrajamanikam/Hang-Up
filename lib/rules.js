/**
 * Deterministic Indian scam signal rules and fallback analyzer.
 * Rules may raise risk scores or supply fallback analysis when AI is unavailable,
 * but every quote returned MUST be an exact substring found in the user input.
 */

import {
  CRITICAL_INTERVENTION_THRESHOLD,
  PIPELINE_STAGES,
  SUSPICIOUS_THRESHOLD,
} from "./config.js";

const SIGNAL_RULES = [
  // Authority & Impersonation
  {
    id: "authority_agency",
    name: "Fake official or law enforcement claim",
    stage: "authority",
    severity: "Critical",
    weight: 26,
    regex: /\b(cbi|police|enforcement directorate|customs|trai|rbi|narcotics|ncb|cyber\s*crime|income\s*tax|supreme\s*court|high\s*court|inspector|magistrate|constable)\b/i,
    why: "Scammers pretend to be Indian agencies like CBI, Police, TRAI, or RBI to frighten you into obeying quickly.",
  },
  {
    id: "authority_courier_kyc",
    name: "Fake parcel, telecom, utility, or KYC authority",
    stage: "authority",
    severity: "High",
    weight: 20,
    regex: /\b(fedex|dhl|blue\s*dart|parcel|kyc|aadhaar?|pan\s*card|sim\s*block|telecom\s*department|electricity|power\s*connection|bill\s*(?:not|un)\s*updated|sbi\s*account|bank\s*manager)\b/i,
    why: "Fraudsters commonly use fake seized parcels, SIM or electricity disconnection, or KYC expiry warnings to start a panic.",
  },

  // Digital Arrest & Isolation / Secrecy
  {
    id: "digital_arrest",
    name: "Fake 'digital arrest' claim",
    stage: "isolation",
    severity: "Critical",
    weight: 38,
    regex: /\b(digital\s*arrest|under\s*arrest|video\s*call\s*interrogation|skype\s*statement|arrest\s*ho\s*jaoge)\b/i,
    why: "'Digital arrest' does not exist in Indian law. Police, CBI, and courts never arrest or question people over video calls.",
  },
  {
    id: "isolation_do_not_disconnect",
    name: "Pressure not to disconnect the call",
    stage: "isolation",
    severity: "Critical",
    weight: 28,
    regex: /\b(do\s*not\s*disconnect|don'?t\s*disconnect|do\s*not\s*hang\s*up|don'?t\s*hang\s*up|stay\s*on\s*(the\s*)?(call|line|video)|call\s*mat\s*katna|phone\s*mat\s*rakhna|line\s*par\s*raho)\b/i,
    why: "Keeping you trapped on the call stops you from checking with family or calling official helplines.",
  },
  {
    id: "isolation_secrecy",
    name: "Demand for secrecy",
    stage: "isolation",
    severity: "Critical",
    weight: 26,
    regex: /\b(don'?t\s*tell\s*(anyone|anybody|family|mummy|mom|papa|dad|wife|husband|friends?)|do\s*not\s*tell\s*(anyone|anybody|family)|keep\s*(this|it)\s*(a\s*)?secret|kisi\s*ko\s*mat\s*batana|kisiko\s*mat\s*batana|ghar\s*par\s*mat\s*batana)\b/i,
    why: "Demanding secrecy is a classic tactic to isolate you from loved ones who would spot the scam immediately.",
  },

  // Fear / Accusation / Threats
  {
    id: "fear_contraband_legal",
    name: "False crime or seized parcel accusation",
    stage: "fear",
    severity: "Critical",
    weight: 24,
    regex: /\b(passports?\s*and\s*drugs|drugs|narcotics|money\s*laundering|seized|arrest\s*warrant|non[- ]bailable\s*warrant|fir\s*registered|verify\s*your\s*innocence|illegal\s*parcel|jail)\b/i,
    why: "Scammers invent frightening criminal charges like drugs, passports, or warrants so panic overrides your caution.",
  },
  {
    id: "fear_account_threat",
    name: "Account block or disconnection threat",
    stage: "fear",
    severity: "High",
    weight: 18,
    regex: /\b(account\s*(will\s*be\s*)?(blocked|suspended|frozen|closed)|band\s*ho\s*jayega|block\s*ho\s*jayega|aadhaar?\s*suspend|number\s*(will\s*be\s*)?(disconnected|blocked)|legal\s*action)\b/i,
    why: "Threatening immediate account freeze or disconnection pressures people into acting without verifying with their bank.",
  },
  {
    id: "urgency_words",
    name: "Artificial time pressure",
    stage: "fear",
    severity: "Medium",
    weight: 12,
    regex: /\b(right\s*now|immediately|urgently|urgent|within\s*\d+\s*(min|minute|minutes|hr|hour|hours)|aaj\s*raat|turant|abhi\s*ke\s*abhi|jaldi|warna|final\s*warning|last\s*chance)\b/i,
    why: "Manufactured deadlines stop you from slowing down and double-checking the claim.",
  },

  // Relative-in-Trouble Pattern
  {
    id: "relative_emergency",
    name: "Relative-in-trouble from unknown number",
    stage: "contact",
    severity: "High",
    weight: 26,
    regex: /\b(phone\s*(is\s*)?(broken|lost|damaged)|friend'?s\s*number|new\s*number|had\s*an\s*accident|in\s*(the\s*)?hospital|police\s*station|i'?ll\s*explain\s*later|baad\s*mein\s*bataunga)\b/i,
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
    regex: /\b(safe\s*account|rbi\s*safe\s*account|escrow\s*account|verify\s*your\s*(account|innocence)|refundable\s*security\s*deposit|processing\s*fee|verification\s*charge)\b/i,
    why: "No government agency or RBI ever has a 'safe account' where you transfer money to prove innocence.",
  },
  {
    id: "payment_demand",
    name: "Urgent money or UPI transfer demand",
    stage: "payment",
    severity: "Critical",
    weight: 24,
    regex: /\b(transfer\s*(?:rs\.?|inr|₹)?\s*[\d,]+|send\s*(?:rs\.?|inr|₹)?\s*[\d,]+|paise\s*bhejo|paise\s*transfer|bhejo|pay\s*now|upi\s*(?:id|par|to))\b/i,
    why: "Pressuring you to transfer funds immediately via UPI or bank transfer is the final goal of the hook.",
  },
  {
    id: "payment_credentials",
    name: "Request for OTP, PIN, CVV, or screen sharing",
    stage: "payment",
    severity: "Critical",
    weight: 30,
    regex: /\b(share\s*(?:your\s*)?(otp|cvv|pin|mpin|upi\s*pin)|otp\s*(?:batao|bhejo|share|send)|cvv|atm\s*pin|upi\s*pin|enter\s*(?:your\s*)?pin|anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|download\s*apk)\b/i,
    why: "OTPs, PINs, CVVs, and screen-sharing apps hand full control of your bank account to the caller.",
  },
  {
    id: "payment_receive_pin",
    name: "Fake 'enter PIN or scan QR to receive money' trap",
    stage: "payment",
    severity: "Critical",
    weight: 28,
    regex: /(?:enter\s*(?:your\s*)?(?:upi\s*)?pin.{0,30}receive|scan\s*(?:the\s*)?qr.{0,30}receive|receive.{0,30}(?:enter\s*(?:your\s*)?pin|qr))/i,
    why: "You never need to enter a UPI PIN or scan a QR code to receive money—doing so sends money out of your account.",
  },
  {
    id: "payment_upi_id",
    name: "Personal or unfamiliar UPI handle",
    stage: "payment",
    severity: "High",
    weight: 18,
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|icici|sbi)\b/i,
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

// Patterns typical of genuine automated bank transaction alerts
const LEGITIMATE_ALERT_RULES = [
  /\b(?:debited|credited|spent|withdrawn)\s+(?:from|to|on|in)\s+(?:a\/c|acct|account)\s*[xX*]+\d{2,4}\b/i,
  /\bif\s+not\s+done\s+by\s+you\b/i,
  /\bif\s+you\s+did\s+not\s+(?:make|authorize|do)\s+this\b/i,
  /\bcall\s+(?:the\s*)?(?:bank\s*)?(?:number|helpline)\s+(?:printed\s+)?on\s+(?:your\s*)?(?:card|debit\s*card|credit\s*card)\b/i,
  /\bnever\s+(?:share|asks?\s+for)\s+(?:your\s+)?otp\b/i,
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

  // Check dangerous indicators that override legit alert dampening
  const hasHardScamTrigger = matches.some((m) =>
    [
      "digital_arrest",
      "isolation_do_not_disconnect",
      "isolation_secrecy",
      "payment_safe_account",
      "payment_credentials",
      "suspicious_link",
      "relative_emergency",
      "authority_agency",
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

/**
 * Build a complete fallback analysis purely from deterministic rules when Gemini is unavailable.
 */
export function buildRulesOnlyResult(rawText, reason = "AI service unavailable") {
  const evaluation = evaluateRules(rawText);
  const { ruleScore, matches, stages, isLikelyLegitAlert, isRelativeEmergency, isDigitalArrest } =
    evaluation;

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
  let sayThis = "I need to check with my family first. I will call back on your official number.";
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
      ? "Hang up now. Call your relative back on the phone number you already saved."
      : "Hang up now. Do not send money, share OTPs, or stay on this video call.";
    whySimple = isDigitalArrest
      ? "CBI, police, ED, customs, and courts never arrest people over video calls, and 'digital arrest' does not exist in Indian law. Asking you not to disconnect, stay secret, or pay a 'safe account' is a scam script."
      : isRelativeEmergency
        ? "Scammers pretend to be a family member with a broken phone and an urgent accident to trigger panic. Demanding instant UPI money and secrecy from family is a classic trap."
        : "This message combines urgent pressure, authority claims, secrecy, or payment demands. Real banks and government officers never demand immediate transfers or OTPs.";
    sayThis = isRelativeEmergency
      ? "I am hanging up and calling your saved number directly right now."
      : "I do not discuss legal or bank matters on calls. Please send an official notice by post. Goodbye.";
    familyAlert = `URGENT: I may be targeted by a ${scamType}. I have stopped talking to them and have not sent money. Please call me right away to help verify.`;
  } else if (verdict === "SUSPICIOUS") {
    scamType = isRelativeEmergency
      ? "Possible Relative-in-Trouble Scam"
      : "Suspicious Urgency or Account Request";
    mainInstruction = isRelativeEmergency
      ? "Do not send money yet. Call your relative on their old saved number first."
      : "Do not click links, share OTPs, or send money. Verify directly with your bank or family.";
    whySimple =
      "Several warning signs appeared, such as urgent pressure, an unfamiliar link or UPI handle, or a request for secrecy. Stop and confirm independently using a number you already trust.";
    sayThis =
      "I cannot send money or verify anything on this call. I will call back using the official number.";
    familyAlert =
      "I received a suspicious call or message asking for urgent action or money. Please help me verify it before I respond.";
  }

  const confidence = isLikelyLegitAlert
    ? 68
    : displayedMatches.length >= 3
      ? 78
      : displayedMatches.length >= 1
        ? 62
        : 45;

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
    analysis_mode: "basic check (AI unavailable)",
  };
}
