'use strict';
const TEXT = {};
(() => {
  const rows = `title|خط المواجهة|FRONTLINE
tagline|محاكاة عسكرية بالواقع المعزز · أهداف رقمية فقط|AR military sim · digital targets only
start|ابدأ اللعب|Start training
friend|اللعب مع صديق|Play with a friend
create|إنشاء غرفة|Create room
join|الانضمام إلى غرفة|Join room
chooseChar|اختيار الشخصية|Character
chooseGear|اختيار المعدات|Equipment
settings|الإعدادات|Settings
rooms|الغرف الخاصة|Private rooms
yourName|اسمك|Your name
passOpt|كلمة مرور (اختيارية)|Password (optional)
passIf|كلمة المرور (إن وجدت)|Password (if any)
roomNo|رقم الغرفة|Room number
back|رجوع|Back
dragRotate|اسحب المجسم لتدويره|Drag to rotate
front|أمام|Front
rear|خلف|Back
right|يمين|Right
left|يسار|Left
idle|انتظار|Idle
walk|مشي|Walk
enter|دخول الساحة|Enter arena
done|تم|Done
testFx|جرّب التأثير|Test effect
room|الغرفة|Room
whatsapp|أرسل الدعوة بواتساب|Invite on WhatsApp
copy|نسخ الرابط|Copy link
share|مشاركة|Share
comeBack|بعد الإرسال ارجع هنا وخلّ الصفحة مفتوحة.|After sending, come back and keep this page open.
duration|مدة الجولة (ثانية)|Round (seconds)
rounds|عدد الجولات|Rounds
ready|أنا جاهز|I'm ready
startRound|ابدأ الجولة|Start round
leave|مغادرة الغرفة|Leave room
camTitle|إذن الكاميرا|Camera permission
camText|الكاميرا تظهر خلف اللعبة على جهازك فقط. ما نسجّل الفيديو ولا نرفعه.|The camera is shown only on your device. Nothing is recorded or uploaded.
motionText|إذا ظهر طلب «الحركة والاتجاه» فوافق عليه لتلتفت بتحريك الجهاز.|Allow motion access to look around by moving the device.
allowCam|السماح بالكاميرا|Allow camera
noCam|اللعب بدون كاميرا|Play without camera
volume|مستوى الصوت|Volume
music|الموسيقى|Music
sfx|المؤثرات والأجواء|Effects and ambience
quality|جودة الرسومات|Graphics quality
low|منخفضة|Low
mid|متوسطة|Medium
high|مرتفعة|High
camera|الكاميرا|Camera
rearCam|الخلفية|Rear
frontCam|الأمامية|Front camera
language|اللغة|Language
orientation|وضع الشاشة|Orientation
auto|تلقائي|Auto
portrait|عمودي|Portrait
landscape|أفقي|Landscape
uiSize|حجم الواجهة|Interface size
privacy|الخصوصية|Privacy
privacyText|يُرسل للاعبي الغرفة: الاسم واختيارك للشخصية والمعدات والطلقات والنقاط. الصورة لا تغادر جهازك.|Players receive your name, loadout, shots and score. Video never leaves your device.
showDevice|إظهار نوع جهازي للآخرين|Show my device type
wipe|مسح بياناتي المحفوظة|Erase saved data
wiped|انمسحت البيانات.|Saved data erased.
noLock|المتصفح ما يسمح بقفل الاتجاه؛ دوّر الجهاز يدويًا.|This browser can't lock orientation; rotate the device.
pause|إيقاف مؤقت|Pause
resume|استئناف|Resume
toRoom|العودة للغرفة|Back to room
hideUi|إخفاء الواجهة|Hide UI
showUi|إظهار الواجهة|Show UI
fire|أطلق|FIRE
again|إعادة اللعب|Play again
exit|خروج|Exit
getReady|استعد|Get ready
go|ابدأ!|GO!
paused|متوقف مؤقتًا|Paused
points|نقطة|pts
hits|أهداف|targets
you|أنت|you
online|متصل|online
isReady|جاهز|ready
notReady|غير جاهز|not ready
moveHint|حرّك الجهاز حولك أو اسحب الشاشة|Move the device around, or swipe
training|تدريب فردي|Training
round|جولة|Round
winner|الفائز|Winner
draw|تعادل|Draw
youWon|فزتم!|You won!
youLost|خسرتم هذه المرة|You lost this time
waitHost|بانتظار صاحب الغرفة|Waiting for the host
connecting|جارٍ الاتصال…|Connecting…
connected|متصل. اختر فريقك ثم اضغط «أنا جاهز».|Connected. Pick a team, then press ready.
creating|ننشئ الغرفة…|Creating room…
sendInvite|أرسل الدعوة لصاحبك.|Send the invite.
needReady|ابدأ يتفعّل لما يجهز الجميع (لاعبان على الأقل).|Start unlocks when everyone is ready (2+ players).
copied|انتسخ الرابط ✓|Link copied ✓
badCode|اكتب رقم الغرفة كاملًا.|Enter the full room number.
errPass|كلمة المرور غير صحيحة.|Wrong password.
errFull|الغرفة ممتلئة.|Room is full.
errLost|انقطع الاتصال بصاحب الغرفة.|Lost connection to the host.
errNoRoom|ما لقينا الغرفة. تأكد أن صاحبها فاتح اللعبة.|Room not found. Make sure the host has the game open.
errTime|انتهت مهلة الاتصال. جرّبوا شبكة أخرى.|Connection timed out. Try another network.
errNet|خطأ في الاتصال.|Connection error.
errLib|تعذر تحميل مكتبة الاتصال. تأكد من الإنترنت.|Could not load the network library.
errCam|تعذر فتح الكاميرا. تأكد من الإذن، أو العب بدون كاميرا.|Camera unavailable. Check permission or play without it.
noGl|المتصفح لا يدعم WebGL، جرّب متصفحًا آخر.|WebGL is not supported in this browser.
invited|وصلتك دعوة. اكتب اسمك ثم اضغط «الانضمام».|You're invited. Enter your name and join.
wantAgain|يبغى جولة ثانية|wants a rematch
asked|أرسلنا طلبك.|Request sent.
nextRound|الجولة التالية|Next round
askAgain|اطلب إعادة اللعب|Ask for a rematch`;
  rows.split('\n').forEach(r => { const [k, ar, en] = r.split('|'); TEXT[k] = { ar, en }; });
})();
