"use client";
import { LegalDoc, type Section } from "./LegalDoc";

const en: Section[] = [
  { h: "Who can use Sila", p: ["You must be 18 or older to create an account. You may add children only as private placeholders in your own tree."] },
  { h: "Be truthful and kind", p: ["Only describe relationships you believe are true. The other person can confirm, correct or decline. Do not use Sila to harass, track or pressure anyone; repeated unwanted requests lead to account removal."] },
  { h: "Favors", p: ["Favors are short requests between people who know each other. Do not post emergencies (call 122 / 123), illegal requests, or other people's private data. Sila is not responsible for help given or received outside the app."] },
  { h: "Hand-off", p: ["Sila connects you and then hands you off to a phone call, WhatsApp or email. Those services have their own terms."] },
  { h: "Safety tools", p: ["You can block or report any account or favor. Reports are reviewed every week by a named person."] },
  { h: "Changes and termination", p: ["We may update these terms and will tell you in the app. You can delete your account at any time."] },
  { h: "Law", p: ["These terms are governed by the laws of the Arab Republic of Egypt."] },
];

const ar: Section[] = [
  { h: "من يمكنه استخدام صِلَة", p: ["يجب أن يكون عمرك ١٨ سنة أو أكثر لإنشاء حساب. يمكنك إضافة الأطفال فقط كعناصر خاصة في شجرتك."] },
  { h: "الصدق واللطف", p: ["صِف فقط العلاقات التي تعتقد أنها صحيحة. يمكن للطرف الآخر التأكيد أو التصحيح أو الرفض. لا تستخدم صِلَة للمضايقة أو التتبع أو الضغط على أحد؛ وتكرار الطلبات غير المرغوب فيها يؤدي إلى حذف الحساب."] },
  { h: "الخدمات", p: ["الخدمات طلبات قصيرة بين أشخاص يعرفون بعضهم. لا تنشر حالات الطوارئ (اتصل بـ ١٢٢ / ١٢٣)، ولا طلبات مخالفة للقانون، ولا بيانات خاصة بالآخرين. صِلَة غير مسؤولة عن المساعدة المقدمة خارج التطبيق."] },
  { h: "التواصل خارج التطبيق", p: ["صِلَة توصلك ثم تسلّمك لمكالمة هاتفية أو واتساب أو بريد إلكتروني، ولهذه الخدمات شروطها الخاصة."] },
  { h: "أدوات الأمان", p: ["يمكنك حظر أي حساب أو الإبلاغ عنه أو عن أي طلب. يراجع شخص محدد البلاغات أسبوعيًا."] },
  { h: "التعديلات وإنهاء الحساب", p: ["قد نحدّث هذه الشروط وسنخبرك داخل التطبيق. ويمكنك حذف حسابك في أي وقت."] },
  { h: "القانون", p: ["تخضع هذه الشروط لقوانين جمهورية مصر العربية."] },
];

export default function LegalTerms() {
  return <LegalDoc kind="terms" ar={ar} en={en} />;
}
