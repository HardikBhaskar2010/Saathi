// MOCK_AI=1: canned answers so the UI and speech can be built and demoed without an API key.
import type { Lang } from "../schema";
import type { Explainer } from "./provider";

const HEART: Record<Lang, { title: string; summary: string; explanation: string; answer: string }> = {
  en: {
    title: "Diagram of the human heart (sample answer)",
    summary: "This is a sample answer. It describes a labelled diagram of the human heart with four chambers.",
    explanation:
      "This is a labelled diagram of the human heart, shown as if you are facing the person. So the heart's left side is on the right of the picture.\n\nAt the top are the large blood vessels. The aorta curves over the top like a walking stick. Next to it is the pulmonary artery, which carries blood to the lungs.\n\nThe upper two chambers are the right atrium, on the left of the picture, and the left atrium, on the right. Below them are the two thicker lower chambers, the right ventricle and the left ventricle. The left ventricle has the thickest wall because it pumps blood to the whole body.\n\nArrows show blood flowing from the body into the right atrium, down to the right ventricle, out to the lungs, back to the left atrium, down to the left ventricle, and out through the aorta.\n\nFor exams, remember: four chambers, and oxygen-rich blood stays on the left side.",
    answer: "This is a sample answer. To the right of the left ventricle is the outer wall of the heart, and above it is the left atrium.",
  },
  hi: {
    title: "मानव हृदय का चित्र (नमूना उत्तर)",
    summary: "यह एक नमूना उत्तर है। यह चार कक्षों वाले मानव हृदय के नामांकित चित्र का वर्णन करता है।",
    explanation:
      "यह मानव हृदय (heart) का नामांकित चित्र है, ऐसे दिखाया गया है जैसे आप व्यक्ति के सामने खड़े हों।\n\nसबसे ऊपर बड़ी रक्त वाहिकाएँ हैं। महाधमनी (aorta) छड़ी की तरह ऊपर मुड़ी हुई है।\n\nऊपर के दो कक्ष दायाँ अलिंद (right atrium) और बायाँ अलिंद (left atrium) हैं। नीचे के दो मोटे कक्ष दायाँ निलय (right ventricle) और बायाँ निलय (left ventricle) हैं।\n\nपरीक्षा के लिए याद रखें: हृदय में चार कक्ष होते हैं।",
    answer: "यह एक नमूना उत्तर है। बाएँ निलय के ऊपर बायाँ अलिंद है।",
  },
  mr: {
    title: "मानवी हृदयाची आकृती (नमुना उत्तर)",
    summary: "हे एक नमुना उत्तर आहे. यात चार कप्पे असलेल्या मानवी हृदयाच्या नामनिर्देशित आकृतीचे वर्णन आहे.",
    explanation:
      "ही मानवी हृदयाची (heart) नामनिर्देशित आकृती आहे, जणू तुम्ही त्या व्यक्तीसमोर उभे आहात.\n\nसर्वात वर मोठ्या रक्तवाहिन्या आहेत. महाधमनी (aorta) काठीसारखी वर वळलेली आहे.\n\nवरचे दोन कप्पे उजवी कर्णिका (right atrium) आणि डावी कर्णिका (left atrium) आहेत. खालचे दोन जाड कप्पे उजवे निलय (right ventricle) आणि डावे निलय (left ventricle) आहेत.\n\nपरीक्षेसाठी लक्षात ठेवा: हृदयाला चार कप्पे असतात.",
    answer: "हे एक नमुना उत्तर आहे. डाव्या निलयाच्या वर डावी कर्णिका आहे.",
  },
};

export const mock: Explainer = {
  async explain(req) {
    await new Promise((r) => setTimeout(r, 1200)); // feel like a real call
    const m = HEART[req.lang];
    return {
      quality: { ok: true, issue: "none", guidance: "" },
      contentType: "diagram",
      title: m.title,
      summary: m.summary,
      explanation: req.question ? "" : m.explanation,
      keyTerms: req.question ? [] : [{ term: "Atrium", meaning: "Upper chamber that receives blood" }, { term: "Ventricle", meaning: "Lower chamber that pumps blood out" }],
      answer: req.question ? m.answer : "",
    };
  },
};
