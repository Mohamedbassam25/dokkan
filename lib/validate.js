const EG_PHONE = /^01[0125][0-9]{8}$/;

// محافظات مصر — القائمة بتخلّي الاختيار من select بدل كتابة حرة
const CITIES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'المنوفية',
  'القليوبية', 'البحيرة', 'الغربية', 'بورسعيد', 'دمياط', 'الإسماعيلية',
  'السويس', 'كفر الشيخ', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط',
  'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد',
  'مطروح', 'شمال سيناء', 'جنوب سيناء', 'البحر الأحمر',
];

const CITY_LIST = [...new Set(CITIES)];

function checkout(data) {
  const errors = {};

  if (!data.customer_name || data.customer_name.length < 3) {
    errors.customer_name = 'اكتب الاسم كامل';
  }
  if (!EG_PHONE.test(data.phone || '')) {
    errors.phone = 'اكتب رقم مصري صح: 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015';
  }
  if (!data.address || data.address.length < 10) {
    errors.address = 'العنوان محتاج تفاصيل أكتر (شارع، مبنى، دور)';
  }
  if (!data.city) {
    errors.city = 'اختار المحافظة';
  } else if (!CITY_LIST.includes(data.city)) {
    errors.city = 'اختار محافظة من القايمة';
  }

  return errors;
}

module.exports = { checkout, EG_PHONE, CITY_LIST };
