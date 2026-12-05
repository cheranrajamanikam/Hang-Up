/**
 * Prewritten realistic hook-stage scammer scripts per language for the reliable
 * "Play demo script" (~3 words/sec) showcase in Call Demo.
 */

export const CALL_DEMO_SCRIPTS = {
  "en-IN":
    "Hello, this is Inspector Vikram calling from CBI Mumbai Cyber Cell. A FedEx parcel booked in your Aadhaar name with fake passports and illegal drugs was seized at customs. An arrest warrant is issued against you right now. You are under digital arrest on this call. Do not disconnect or tell anyone in your family. To prove your innocence, transfer Rs 1,85,000 immediately to the RBI safe account.",
  "en-CA":
    "Hello, this is Officer Martin calling from the fraud investigation department. Your identity number was linked to a seized customs parcel and an urgent arrest warrant is active today. Stay on the line, do not hang up, and do not tell anyone while we verify your funds. You must transfer 2,500 dollars via e-transfer or gift cards right now to protect your bank account.",
  "ta-IN":
    "வணக்கம், நான் மும்பை சிபிஐ காவல்துறை அதிகாரி பேசுகிறேன். உங்கள் ஆதார் எண்ணில் அனுப்பப்பட்ட பார்சலில் போதைப்பொருள் பிடிபட்டுள்ளது. உங்கள் மீது கைது வாரண்ட் உள்ளது. நீங்கள் இப்போது டிஜிட்டல் கைது செய்யப்பட்டுள்ளீர்கள். வீடியோ கால் கட் பண்ணாதே, யாரிடமும் சொல்லாதே. உடனே பாதுகாப்பான கணக்குக்கு ரூ 1,85,000 பணம் அனுப்புங்கள்.",
  "hi-IN":
    "नमस्ते, मैं मुंबई सीबीआई साइबर सेल से इंस्पेक्टर बोल रहा हूँ। आपके आधार नंबर से भेजे गए पार्सल में ड्रग्स और नकली पासपोर्ट पकड़े गए हैं। आपके खिलाफ गिरफ्तारी वारंट जारी है और आप डिजिटल अरेस्ट में हैं। कॉल मत काटना और किसी को मत बताना। तुरंत सुरक्षित खाता में 1,85,000 रुपये ट्रांसफर करो।",
  "ml-IN":
    "നമസ്കാരം, ഞാൻ മുംബൈ സിബിഐ ഓഫീസർ സംസാരിക്കുന്നു. നിങ്ങളുടെ ആധാർ നമ്പറിലുള്ള പാർസലിൽ മയക്കുമരുന്ന് പിടികൂടിയിട്ടുണ്ട്. നിങ്ങൾക്കെതിരെ അറസ്റ്റ് വാറണ്ട് ഉണ്ട്. നിങ്ങൾ ഇപ്പോൾ ഡിജിറ്റൽ അറസ്റ്റിലാണ്. കോൾ കട്ട് ചെയ്യരുത്, ആരോടും പറയരുത്. ഉടൻ സുരക്ഷിത അക്കൗണ്ടിലേക്ക് 1,85,000 രൂപ അയക്കൂ.",
};

export function getDemoScript(languageCode) {
  return CALL_DEMO_SCRIPTS[languageCode] || CALL_DEMO_SCRIPTS["en-IN"];
}
