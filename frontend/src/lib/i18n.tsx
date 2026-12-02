'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'bn' | 'en';
export const LANG_KEY = 'qap-lang';

// English translations, keyed by the Bengali UI string. t('বাংলা') returns the
// English text when the language is English, otherwise the Bengali text itself.
// Data (student/subject names, amounts, dates) is never translated — only UI.
const EN: Record<string, string> = {
  // Shell / navigation
  'ড্যাশবোর্ড': 'Dashboard',
  'ছাত্রছাত্রী': 'Students',
  'ফি আদায়': 'Collect Fee',
  'বকেয়া তালিকা': 'Dues List',
  'আদায়ের ইতিহাস': 'Payment History',
  'ব্যয়ের হিসাব': 'Expenses',
  'শিক্ষক': 'Teachers',
  'শিক্ষকের নাম': 'Teacher',
  'রুটিন': 'Routine',
  'বিষয় ও শ্রেণি': 'Subjects & Classes',
  'রিপোর্ট': 'Reports',
  'সেটিংস': 'Settings',
  'ফি রশিদ': 'Fee Receipt',
  'অনুসন্ধানী শিক্ষালয় পাবনা': 'Quest Academy Pabna',
  'আদর্শ কোচিং বিভাগ': 'Adarsha Coaching Division',
  'শিবপুর বাজার, আটঘরিয়া, পাবনা': 'Shibpur Bazar, Atgharia, Pabna',
  'স্কুল ম্যানেজমেন্ট সফটওয়্যার': 'School Management Software',
  'মেনু বন্ধ করুন': 'Close menu',
  'মেনু': 'Menu',
  'লাইট মোড': 'Light Mode',
  'নাইট মোড': 'Night Mode',
  // Common
  'লোড হচ্ছে…': 'Loading…',
  'প্রথমবার লগইনে একটু সময় লাগতে পারে — অনুগ্রহ করে অপেক্ষা করুন।': 'The first login can take a few seconds — please wait.',
  'মাস': 'Month',
  'সংরক্ষণ': 'Save',
  'বাতিল': 'Cancel',
  'মুছুন': 'Delete',
  'সম্পাদনা': 'Edit',
  'বিস্তারিত': 'Details',
  'নাম': 'Name',
  'শ্রেণি': 'Class',
  'রোল': 'Roll',
  'মোবাইল': 'Mobile',
  'তারিখ': 'Date',
  'টাকা': 'Amount',
  'মাধ্যম': 'Method',
  'ছাত্র': 'Student',
  'সব শ্রেণি': 'All Classes',
  'সব': 'All',
  'খাত': 'Head',
  'অবস্থা': 'Status',
  'সক্রিয়': 'Active',
  'নিষ্ক্রিয়': 'Inactive',
  'হ্যাঁ': 'Yes',
  'না': 'No',
  // Dashboard
  'মোট ছাত্র': 'Total Students',
  'মোট শিক্ষক': 'Total Teachers',
  'এই মাসের আদায়': 'Collected This Month',
  'মোট বকেয়া': 'Total Due',
  'মাসিক ফি আদায় (১২ মাস)': 'Monthly Fee Collection (12 Months)',
  'শ্রেণিভিত্তিক আদায়': 'Collection by Class',
  'আদায়': 'Collected',
  'বকেয়া ফি': 'Pending Fees',
  'বকেয়া': 'Due',
  'কোনো বকেয়া নেই।': 'No dues.',
  'সাম্প্রতিক আদায়': 'Recent Collections',
  'রশিদ': 'Receipt',
  // Students
  'খুঁজুন (নাম/রোল)': 'Search (name/roll)',
  'নাম বা রোল': 'Name or roll',
  '＋ নতুন ছাত্র': '+ New Student',
  'ছাত্র সম্পাদনা': 'Edit Student',
  'নতুন ছাত্র': 'New Student',
  'নাম *': 'Name *',
  'মাসিক ফি': 'Monthly Fee',
  'ভর্তির তারিখ': 'Admission Date',
  'বিভাগ': 'Division',
  'প্রতিষ্ঠানের ধরন': 'Institution Type',
  'প্রোগ্রাম': 'Program',
  'কোর্স': 'Course',
  'জন্ম তারিখ': 'Date of Birth',
  'অন্যান্য': 'Other',
  'মাসিক ফি (৳)': 'Monthly Fee (৳)',
  'ভর্তি': 'Admitted',
  'কোনো ছাত্র পাওয়া যায়নি।': 'No student found.',
  'কোনো শিক্ষক পাওয়া যায়নি।': 'No teacher found.',
  'কোনো আদায় পাওয়া যায়নি।': 'No payments found.',
  'আপডেট হয়েছে।': 'Updated.',
  'মোছা হয়েছে।': 'Deleted.',
  'এই ছাত্রকে মুছবেন?': 'Delete this student?',
  // Collect / Ledger / CollectForm
  'ছাত্র খুঁজুন': 'Find Student',
  'নাম বা রোল লিখুন': 'Type name or roll',
  'ভর্তির মাস:': 'Admission Month:',
  'মাসিক ফি:': 'Monthly Fee:',
  'পরিশোধিত পর্যন্ত:': 'Paid Through:',
  'মোট বকেয়া:': 'Total Due:',
  'পরিশোধ:': 'Paid:',
  'বকেয়া:': 'Due:',
  'Collect for this month': 'Collect for this month',
  'এই মাসের ফি নিন': 'Collect for this month',
  'মাস নির্বাচন করুন (এক রশিদে একাধিক মাস নেওয়া যাবে):': 'Select months (multiple months can be taken in one receipt):',
  'ফির খাত': 'Fee Head',
  'মন্তব্য': 'Note',
  'আদায় করুন ও রশিদ দেখুন': 'Collect & Show Receipt',
  'সংরক্ষণ হচ্ছে…': 'Saving…',
  'অন্তত একটি মাস নির্বাচন করুন।': 'Select at least one month.',
  'বাদ': 'Remove',
  'রশিদ — ': 'Receipt — ',
  'প্রিন্ট / PDF': 'Print / PDF',
  'প্রিন্ট': 'Print',
  'প্রিন্ট / PDF ডাউনলোড': 'Print / Download PDF',
  'প্রিন্ট করলে শুধু রশিদটিই ছাপা হবে (A4 ল্যান্ডস্কেপ, দুটি কপি পাশাপাশি)।': 'Printing will print only the receipt (A4 landscape, two copies side by side).',
  'রশিদ পাওয়া যায়নি।': 'Receipt not found.',
  'রশিদ পাতা': 'Receipt Page',
  '← ছাত্র তালিকা': '← Student List',
  '১২ মাসের লেজার': '12-Month Ledger',
  'Unique ID:': 'Unique ID:',
  'মোবাইল:': 'Mobile:',
  'ভর্তি:': 'Admitted:',
  'বিভাগ:': 'Division:',
  'প্রতিষ্ঠান:': 'Institution:',
  'প্রোগ্রাম:': 'Program:',
  'মোট পরিশোধ:': 'Total Paid:',
  // Dues
  'পরিশোধিত পর্যন্ত': 'Paid Through',
  'এই মাসে কোনো বকেয়া নেই।': 'No dues this month.',
  'লেজার': 'Ledger',
  // Payments
  'বাতিল করুন': 'Void',
  'রশিদ বাতিল হয়েছে।': 'Receipt voided.',
  // Expenses
  'মোট ব্যয়': 'Total Expense',
  '＋ নতুন ব্যয়': '+ New Expense',
  'ব্যয় সম্পাদনা': 'Edit Expense',
  'নতুন ব্যয়': 'New Expense',
  'বিবরণ *': 'Description *',
  'ভেন্ডর': 'Vendor',
  'ভাউচার নং': 'Voucher No.',
  'রশিদের ছবি (PNG/JPEG)': 'Receipt Photo (PNG/JPEG)',
  'আপলোড হচ্ছে…': 'Uploading…',
  'ছবি পর্যালোচনা করুন — সংরক্ষণ করলে ব্যয়ের সাথে যুক্ত হবে।': 'Review the photo — it will be attached to the expense when saved.',
  'ছবি আপলোড হয়েছে — পর্যালোচনা করে সংরক্ষণ করুন।': 'Photo uploaded — review and save.',
  'শুধু PNG বা JPEG ছবি দেওয়া যাবে।': 'Only PNG or JPEG photos are allowed.',
  'এই ব্যয় মুছবেন?': 'Delete this expense?',
  'ব্যয় যোগ হয়েছে।': 'Expense added.',
  'এই মাসে কোনো ব্যয় নেই।': 'No expenses this month.',
  'ভাউচার': 'Voucher',
  // Teachers
  '＋ নতুন শিক্ষক': '+ New Teacher',
  'শিক্ষক সম্পাদনা': 'Edit Teacher',
  'নতুন শিক্ষক': 'New Teacher',
  'পদবি': 'Designation',
  'ইমেইল': 'Email',
  'মাসিক বেতন': 'Monthly Salary',
  'যোগদানের তারিখ': 'Joining Date',
  'লিঙ্গ': 'Gender',
  'রক্তের গ্রুপ': 'Blood Group',
  'ঠিকানা': 'Address',
  'বেতন': 'Salary',
  'বেতন দিন': 'Pay Salary',
  'এই শিক্ষককে মুছবেন?': 'Delete this teacher?',
  'বেতনের ইতিহাস': 'Salary History',
  // Reports
  'মোট আয়': 'Total Income',
  'নিট': 'Net',
  'দৈনিক হিসাব (Day Book)': 'Day Book',
  'ধরন': 'Type',
  'বিবরণ': 'Description',
  'শ্রেণিভিত্তিক আদায় বনাম প্রত্যাশিত': 'Collection vs Expected by Class',
  'প্রত্যাশিত': 'Expected',
  'বকেয়া ছাত্র (Defaulters)': 'Defaulters',
  'আয়': 'Income',
  'ব্যয়': 'Expense',
  // Subjects
  'শ্রেণি দিয়ে ফিল্টার': 'Filter by Class',
  'মোট বিষয়': 'Total Subjects',
  'বিষয় সম্পাদনা': 'Edit Subject',
  'নতুন বিষয়': 'New Subject',
  'বিষয়ের নাম *': 'Subject Name *',
  'কোড': 'Code',
  'সংরক্ষিত হয়েছে।': 'Saved.',
  'এই বিষয় মুছবেন?': 'Delete this subject?',
  'কোনো বিষয় পাওয়া যায়নি।': 'No subject found.',
  // Routine
  'ভিউ': 'View',
  'সাপ্তাহিক': 'Weekly',
  'তারিখভিত্তিক': 'By Date',
  'প্রথম দিন': 'First Day',
  'দিন সংখ্যা (১–৩১)': 'Number of Days (1–31)',
  'Save Routine': 'Save Routine',
  'Discard': 'Discard',
  '＋ Add Period': '+ Add Period',
  '− Remove Period': '− Remove Period',
  'Period Times (সব শ্রেণির জন্য একই)': 'Period Times (same for all classes)',
  'সেল সম্পাদনা': 'Edit Cell',
  'বিষয়': 'Subject',
  'শিক্ষক (তালিকা বা নিজে লিখুন)': 'Teacher (list or type)',
  'সেলে বসান (ড্রাফট)': 'Set Cell (Draft)',
  'Clear': 'Clear',
  'বন্ধ': 'Close',
  'রুটিন সংরক্ষিত হয়েছে।': 'Routine saved.',
  'অসংরক্ষিত সব পরিবর্তন বাতিল করবেন?': 'Discard all unsaved changes?',
  'সময় পরিবর্তন করলে সব শ্রেণির একই পিরিয়ডের সময় বদলে যাবে — Save Routine চাপলে সংরক্ষিত হবে।': 'Changing a time changes that period for all classes — saved when you press Save Routine.',
  'বিঃদ্রঃ রুটিন পরিবর্তনশীল; পরীক্ষার দিন ও ছুটির দিনে ক্লাস হবে না।': 'Note: The routine may change; there are no classes on exam days and holidays.',
  'পরীক্ষা': 'Exam',
  'ছুটি': 'Holiday',
  'সকাল': 'Morning',
  'সময়': 'Time',
  'বার': 'Day',
  '— খালি —': '— Empty —',
  'পিরিয়ড': 'Period',
  'শুরু': 'Start',
  'শেষ': 'End',
  'ম ঘণ্টা': 'th Period',
  'শ্রেণীঃ': 'Class:',
  'বিভাগঃ': 'Section:',
  'তারিখ:': 'Date:',
  'দিন': 'days',
  'সাপ্তাহিক রুটিন': 'Weekly Routine',
  // Settings
  'প্রতিষ্ঠান': 'Institute',
  'প্রতিষ্ঠানের নাম': 'Institute Name',
  'ফোন': 'Phone',
  'শিক্ষাবর্ষ': 'Academic Year',
  'ভর্তি ফি': 'Admission Fee',
  'ফি সেটআপ (মাসিক টিউশন ফি)': 'Fee Setup (Monthly Tuition Fee)',
  'শ্রেণি তালিকা': 'Class List',
  'শ্রেণি মুছবেন?': 'Do you want to delete this class?',
  'নতুন শ্রেণির নাম': 'New class name',
  'যোগ করুন': 'Add',
  'রুটিনের সেটিংস': 'Routine Settings',
  'SMS সেটিংস': 'SMS Settings',
  'SMS পাঠানো কনফিগার করা হয়নি — কোনো SMS টোকেন সংরক্ষিত নেই, তাই এই অ্যাপ থেকে SMS পাঠানো হবে না। নিচের ফিল্ডগুলো শুধু টেমপ্লেট/সেটিংস সংরক্ষণের জন্য।': 'SMS sending is not configured — no SMS token is saved, so no SMS will be sent from this app. The fields below are only for saving templates/settings.',
  'Sender ID': 'Sender ID',
  'টোকেন সংরক্ষিত?': 'Token Saved?',
  'ফি টেমপ্লেট': 'Fee Template',
  'চেক-ইন টেমপ্লেট': 'Check-in Template',
  'চেক-আউট টেমপ্লেট': 'Check-out Template',
  'জন্মদিন টেমপ্লেট': 'Birthday Template',
  'রেজাল্ট টেমপ্লেট': 'Result Template',
  'অটো ফি SMS': 'Auto Fee SMS',
  'অটো হাজিরা SMS': 'Auto Attendance SMS',
  'অটো জন্মদিন SMS': 'Auto Birthday SMS',
  'সেটিংস সংরক্ষিত হয়েছে।': 'Settings saved.',
  'ভাষা': 'Language',
  'ভাষা পরিবর্তন করুন': 'Change Language',
  'বাংলা': 'Bengali',
  'English': 'English',
  // Status
  'পরিশোধিত': 'Paid',
  'আংশিক': 'Partly Paid',
  'আসন্ন': 'Upcoming',
  'ভর্তি হয়নি': 'Not Admitted',
  'Not admitted yet': 'Not admitted yet',
  // Dynamic / templated strings (use t('...', {name: x}))
  'রুটিন সংরক্ষণ করুন': 'Save Routine',
  'পরিবর্তন বাতিল': 'Discard',
  '＋ পিরিয়ড যোগ করুন': '+ Add Period',
  '− পিরিয়ড মুছুন': '− Remove Period',
  'নিশ্চিত? আবার চাপুন — শেষ পিরিয়ড মুছবে': 'Sure? Press again — the last period will be removed',
  'অসংরক্ষিত পরিবর্তন: {n}টি': 'Unsaved changes: {n}',
  'Save Routine চাপলে সংরক্ষিত হবে। প্রিন্ট/PDF-এ শুধু সংরক্ষিত তথ্য দেখাবে।': 'Press Save Routine to save. Print/PDF shows saved data only.',
  'শিক্ষক-সংঘর্ষ: {t} একই সময়ে {c} শ্রেণিতেও আছেন।': 'Teacher conflict: {t} is also in class {c} at the same time.',
  'শিক্ষক-সংঘর্ষ: {t} একই সময়ে {c} শ্রেণিতে আছেন — এই শিক্ষক নেওয়া যাবে না।': 'Teacher conflict: {t} is also in class {c} at the same time — this teacher cannot be taken.',
  'সক্রিয় / মোট {n}': 'Active / Total {n}',
  'প্রত্যাশিত {n}': 'Expected {n}',
  'বকেয়া ছাত্র {n} জন': '{n} students with dues',
  'আদায় {c} / বকেয়া {p}': 'Collected {c} / Due {p}',
  'ছাত্র যোগ হয়েছে। Unique ID: {id}': 'Student added. Unique ID: {id}',
  'শিক্ষক যোগ হয়েছে। Employee ID: {id}': 'Teacher added. Employee ID: {id}',
  '{name}-এর বেতন সংরক্ষিত হয়েছে।': 'Salary saved for {name}.',
  '{cls}-এর ফি সংরক্ষিত হয়েছে।': 'Fee saved for {cls}.',
  'রশিদ {no} বাতিল করবেন?': 'Void receipt {no}?',
  'মোট {n}টি ব্যয় — {total}': 'Total {n} expenses — {total}',
  '{n}ম ঘণ্টা': '{n}th Period',
  'পিরিয়ড {n} — শুরু': 'Period {n} — Start',
  'পিরিয়ড {n} — শেষ': 'Period {n} — End',
  'সেল সম্পাদনা — {day}, পিরিয়ড {p} ({cls})': 'Edit Cell — {day}, Period {p} ({cls})',
  'তারিখ: {start} থেকে {days} দিন': 'Date: {start} for {days} days',
  'ডেটা মোড:': 'Data Mode:',
  '— এই ওয়েবসাইটের তথ্য নিজস্ব PostgreSQL-এ থাকে; Google Sheet-এর সাথে সিঙ্ক হয় না।': '— This website’s data lives in its own PostgreSQL; it does not sync with Google Sheet.',
  'PostgreSQL (নিজস্ব ডেটাবেস)': 'PostgreSQL (own database)',
  'ফি রশিদ {no}': 'Fee Receipt {no}',
  'শিবপুর, আটঘরিয়া, পাবনা': 'Shibpur, Atgharia, Pabna',
  'খালি করুন': 'Clear',
  'নগদ': 'Cash',
  'বিকাশ': 'bKash',
  'ব্যাংক': 'Bank',
  'বকেয়া/আসন্ন': 'Due/Upcoming',
  'মোট:': 'Total:',
  'বর্তমান ভাষা': 'Current Language',
  'ভাষা পরিবর্তন করলে পুরো ওয়েবসাইটের ভাষা বদলে যাবে।': 'Changing the language will change the whole website’s language.',
  // Public homepage / login / users
  'ব্যবহারকারী': 'Users',
  'লগইন': 'Login',
  'লগআউট': 'Logout',
  'সুপার অ্যাডমিন': 'Super Admin',
  'অ্যাডমিন': 'Admin',
  'এই পাতা দেখার অনুমতি নেই।': 'You do not have permission to view this page.',
  'প্রথম পাতা': 'Home',
  'শ্রেণিসমূহ': 'Classes',
  'নোটিশ': 'Notices',
  'যোগাযোগ': 'Contact',
  'আনন্দে শিখি, আত্মবিশ্বাসে এগিয়ে যাই': 'Learn with joy, move ahead with confidence',
  'পঞ্চম থেকে দশম শ্রেণি পর্যন্ত — অভিজ্ঞ শিক্ষকদের তত্ত্বাবধানে নিয়মিত ক্লাস, পরীক্ষা ও রুটিন। শিবপুর, আটঘরিয়া, পাবনা।': 'Classes Five to Ten — regular classes, exams and routines under experienced teachers. Shibpur, Atgharia, Pabna.',
  'ভর্তি চলছে': 'Admissions Open',
  'আনন্দে শিখি,': 'Learn with joy,',
  'আত্মবিশ্বাসে এগিয়ে যাই': 'Move ahead with confidence',
  'এক জায়গায় পঞ্চম থেকে দশম শ্রেণি, নূরানী কোরআন ও কম্পিউটার শিক্ষা!': 'Everything in one place — Classes Five to Ten, Nurani Quran and Computer Training!',
  'ক্লাস ৫-১০': 'Classes 5–10',
  'ইংলিশ': 'English',
  'কোনো ক্লাস পাওয়া যায়নি।': 'No class found.',
  'খুঁজুন': 'Search',
  'অনুসন্ধান': 'Search',
  'ভর্তি হতে যোগাযোগ করুন': 'Contact Us for Admission',
  'শ্রেণি বেছে নিন': 'Choose a Class',
  'রুটিন দেখুন': 'View Routine',
  'কেন QAP': 'Why QAP',
  'অভিজ্ঞ শিক্ষক': 'Experienced Teachers',
  'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।': 'Experienced and caring teachers for every subject.',
  'ছোট ব্যাচে পড়ানো': 'Small Batches',
  'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।': 'Small batches so every student gets individual attention.',
  'নিয়মিত পরীক্ষা': 'Regular Exams',
  'সাপ্তাহিক ও মাসিক পরীক্ষায় নিয়মিত মূল্যায়ন।': 'Regular weekly and monthly exams for steady assessment.',
  'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।': 'A well-planned weekly routine keeps learning consistent.',
  'আমাদের শিক্ষকবৃন্দ': 'Our Teachers',
  'কোনো শিক্ষকের তথ্য পাওয়া যায়নি।': 'No teacher information available.',
  'নোটিশ বোর্ড': 'Notice Board',
  'এখনো কোনো নোটিশ প্রকাশিত হয়নি।': 'No notices have been published yet.',
  'ভর্তির জন্য যোগাযোগ': 'Contact for Admission',
  'কল করুন': 'Call',
  'পরিচালক': 'Director',
  'মোঃ রাকিবুল ইসলাম': 'Md. Rakibul Islam',
  'সব অধিকার সংরক্ষিত': 'All rights reserved',
  'প্রতি মাসে': 'per month',
  'ক্লাসের রুটিন': 'Class Routine',
  'রুটিন এখনো প্রকাশিত হয়নি।': 'The routine has not been published yet.',
  'শ্রেণি নির্বাচন করুন': 'Select a Class',
  // Login / setup
  'ব্যবহারকারীর নাম': 'Username',
  'পাসওয়ার্ড': 'Password',
  'পাসওয়ার্ড নিশ্চিত করুন': 'Confirm Password',
  'আপনার নাম': 'Your Name',
  'সুপার অ্যাডমিন সেটআপ': 'Super Admin Setup',
  'প্রথমবারের মতো সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন।': 'Create the Super Admin account for the first time.',
  'লগইন করুন': 'Log In',
  '← প্রথম পাতায় ফিরুন': '← Back to Home',
  'পাসওয়ার্ড দুটি মিলছে না।': 'The two passwords do not match.',
  'সব ঘর পূরণ করুন।': 'Please fill in all fields.',
  // Users page
  'নতুন অ্যাডমিন যোগ করুন': 'Add New Admin',
  'নতুন পাসওয়ার্ড': 'New Password',
  'পাসওয়ার্ড বদলান': 'Change Password',
  'নিষ্ক্রিয় করুন': 'Disable',
  'সক্রিয় করুন': 'Enable',
  'পাসওয়ার্ড বদলানো হয়েছে।': 'Password changed.',
  'অ্যাডমিন যোগ হয়েছে।': 'Admin added.',
  'তৈরির তারিখ': 'Created',
  'ভূমিকা': 'Role',
  'কোনো ব্যবহারকারী পাওয়া যায়নি।': 'No users found.',
  'পাসওয়ার্ড লিখুন।': 'Please enter a password.',
};

export function translate(s: string, lang: Lang): string {
  if (lang === 'bn') return s;
  return EN[s] ?? s;
}

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (s: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<LangCtx>({ lang: 'bn', setLang: () => {}, t: (s) => s });

export function useLang() {
  return useContext(Ctx);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('bn');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'bn') {
        setLangState(saved);
        document.documentElement.lang = saved === 'en' ? 'en' : 'bn';
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* storage unavailable */
    }
    document.documentElement.lang = l === 'en' ? 'en' : 'bn';
  }, []);

  const t = useCallback(
    (s: string, vars?: Record<string, string | number>) => {
      let out = translate(s, lang);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) out = out.split('{' + k + '}').join(String(v));
      }
      return out;
    },
    [lang],
  );

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}
