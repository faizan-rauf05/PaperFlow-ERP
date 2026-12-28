/**
 * Terms and conditions printed on quotations and invoices (English, with the
 * same terms in Arabic). Fixed text for now — not editable in the app.
 *
 * The English is the reference: the Arabic is its translation, clause for
 * clause, so the two always say the same thing.
 */

/** Who cheques are made out to. */
export const CHEQUE_PAYEE = "ECO International";

export const TERMS_TITLE_EN = "Terms and Conditions";
export const TERMS_TITLE_AR = "البنود والشروط";

export const TERMS_EN = [
  "Cliché full amount should be paid on the order opening.",
  "Final printing colors on any product may have a 10% to 15% color variation, which is considered acceptable.",
  "There may be a difference in the final quantities on delivery of up to 15% more or less. The invoice is issued according to the final quantity, and is automatically adjusted on the final invoice.",
  "Validity of this quotation is 10 days only.",
  "Payment: 60% in advance (when the order is requested) and the remaining balance is to be paid before delivery. When the customer pays the advance amount, it is considered a signature on the quotation.",
  `Cheques should be made payable to "${CHEQUE_PAYEE}".`,
  "The client should receive the full order within a maximum of 15 to 20 business days from the date of sample approval.",
  "For any items stored for more than 10 days from the date of invoice release, an amount of KWD 25.000 will be charged per day per pallet.",
];

export const TERMS_AR = [
  "يجب دفع كامل مبلغ الكليشيه عند فتح الطلب.",
  "قد يكون هناك تباين في ألوان الطباعة النهائية لأي منتج بنسبة تتراوح بين 10% و15%، وهو أمر مقبول.",
  "قد يكون هناك اختلاف في الكميات النهائية عند التسليم بنسبة زيادة أو نقصان تصل إلى 15%. ويتم إصدار الفاتورة بحسب الكمية النهائية، وتُعدَّل تلقائيًا في الفاتورة النهائية.",
  "مدة صلاحية عرض السعر هذا 10 أيام فقط.",
  "الدفع: 60% مقدمًا (عند طلب الطلبية)، ويُدفع المبلغ المتبقي قبل التسليم. ويُعتبر دفع العميل للمبلغ المقدم بمثابة توقيع على عرض السعر.",
  `يجب أن تُحرَّر الشيكات باسم "${CHEQUE_PAYEE}".`,
  "يجب أن يستلم العميل الطلبية كاملة خلال مدة أقصاها من 15 إلى 20 يوم عمل من تاريخ اعتماد العينة.",
  "عن أي بضاعة يتجاوز تخزينها 10 أيام من تاريخ إصدار الفاتورة، يُحتسب مبلغ 25.000 دينار كويتي عن كل يوم لكل طبلية.",
];

/** Opening line printed on the quotation, just under the customer's name. */
export const QUOTE_INTRO =
  "Dear Sir/Madam, thank you for your enquiry. We are pleased to offer you the following quotation for your requirements.";
