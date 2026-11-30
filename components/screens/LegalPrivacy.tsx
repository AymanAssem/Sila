"use client";
import { LegalDoc, type Section } from "./LegalDoc";

const en: Section[] = [
  { h: "What Sila is", p: ["Sila helps you map your family and circles, see how you are related to someone, and ask your people for a short favor. Sila is not a messaging app: there is no inbox, feed, comments or likes."] },
  { h: "What we collect", p: ["Account: phone number (for sign-in), optional email, language and privacy choice, and confirmation that you are 18 or older.", "Your tree: people you add (name, gender, optional birth year and city) and the relationships you describe. Children can only be private placeholders without photos.", "Favors: the text you write, category, city, chosen circles and the answers you give.", "Device: push-notification tokens if you turn notifications on."] },
  { h: "Who can see what", p: ["People you add are visible only to you until they join and confirm.", "Unconfirmed links are invisible to everyone except the people involved.", "Your phone, WhatsApp and email are never shown because of a relationship. They are shared only when you choose to help with a favor, only with the requester, and only for 24 hours.", "Your privacy level (Only me / Confirmed / Friends of friends) limits who can see your name in paths and favors. The stricter of two people's settings always wins."] },
  { h: "Why we use it (legal basis)", p: ["To provide the service you asked for (contract), with your consent for optional features such as notifications, and to keep the service safe (legitimate interest), in line with Egypt's Personal Data Protection Law No. 151 of 2020."] },
  { h: "Your rights", p: ["You can export your data (Me → Download my data), correct it, and delete your account at any time (Me → Delete account). Deletion removes your account, your person, your links and every placeholder you created."] },
  { h: "Storage & security", p: ["Data is stored in a managed Postgres database with row-level security on every table, encrypted in transit and at rest. We do not sell personal data and we do not use it for advertising."] },
  { h: "Contact", p: ["Questions or requests: privacy contact to be added before launch."] },
];

const ar: Section[] = [
  { h: "ما هي صِلَة", p: ["تساعدك صِلَة على رسم شجرة عائلتك ودوائرك، ومعرفة صلة القرابة بينك وبين شخص ما، وطلب خدمة قصيرة من ناسك. صِلَة ليست تطبيق رسائل: لا يوجد صندوق رسائل ولا منشورات ولا تعليقات ولا إعجابات."] },
  { h: "ما البيانات التي نجمعها", p: ["الحساب: رقم الهاتف (لتسجيل الدخول)، والبريد الإلكتروني اختياريًا، واللغة ومستوى الخصوصية، وتأكيد أن عمرك ١٨ سنة أو أكثر.", "شجرتك: الأشخاص الذين تضيفهم (الاسم والنوع وسنة الميلاد والمدينة اختياريًا) والعلاقات التي تصفها. يمكن إضافة الأطفال كعناصر خاصة فقط وبدون صور.", "الخدمات: نص الطلب والتصنيف والمدينة والدوائر المختارة والردود.", "الجهاز: رموز الإشعارات إذا قمت بتفعيلها."] },
  { h: "من يرى ماذا", p: ["الأشخاص الذين تضيفهم تراهم أنت فقط حتى ينضموا ويؤكّدوا.", "الصلات غير المؤكَّدة لا يراها أحد غير أطرافها.", "رقمك وواتساب وبريدك لا تظهر أبدًا بسبب القرابة. تُشارك فقط عندما تختار المساعدة في خدمة، ومع صاحب الطلب فقط، ولمدة ٢٤ ساعة.", "مستوى الخصوصية (أنا فقط / المؤكَّدون / أصدقاء الأصدقاء) يحدد من يرى اسمك في المسارات والطلبات، ويُطبَّق الإعداد الأكثر تشددًا بين الطرفين دائمًا."] },
  { h: "لماذا نستخدم البيانات (الأساس القانوني)", p: ["لتقديم الخدمة التي طلبتها، وبموافقتك على المزايا الاختيارية مثل الإشعارات، وللحفاظ على أمان الخدمة، وفقًا لقانون حماية البيانات الشخصية المصري رقم ١٥١ لسنة ٢٠٢٠."] },
  { h: "حقوقك", p: ["يمكنك تنزيل بياناتك (أنا ← تنزيل بياناتي)، وتصحيحها، وحذف حسابك في أي وقت (أنا ← حذف الحساب). يحذف ذلك حسابك وملفك وصلاتك وكل من أضفتهم في شجرتك."] },
  { h: "التخزين والأمان", p: ["تُحفظ البيانات في قاعدة بيانات Postgres مُدارة مع أمان على مستوى الصفوف لكل جدول، ومشفرة أثناء النقل والتخزين. لا نبيع البيانات الشخصية ولا نستخدمها للإعلانات."] },
  { h: "التواصل", p: ["للأسئلة والطلبات: سيُضاف عنوان التواصل الخاص بالخصوصية قبل الإطلاق."] },
];

export default function LegalPrivacy() {
  return <LegalDoc kind="privacy" ar={ar} en={en} />;
}
