-- Phase 2 class detail sections (public /class/[key], one per class).
-- New models: ClassAccordion ('কী কী থাকছে' expandable items),
-- ClassExclusive ('কোর্স এক্সক্লুসিভ ফিচার' cards), ClassSyllabus
-- ('কোর্স সিলেবাস' expandable subject rows) and ClassFaq ('সচরাচর
-- জিজ্ঞাসা'). ClassDetail gains group (batch card, e.g. 'ক্লাস ৫-৮' /
-- 'এসএসসি' — the coaching page groups its batch cards by it, so a
-- class added later from /class-customize appears automatically) and
-- paymentInfo ('যেভাবে পেমেন্ট করবেন'). All edited from
-- /class-customize. Teachers and testimonials are NOT stored per class
-- — the class page reads them from the existing public teachers /
-- testimonials APIs. Seeded for all 6 classes. NOTE: updatedAt has no
-- DEFAULT in Prisma's schema, so the seed rows set createdAt/updatedAt
-- explicitly.

CREATE TABLE "ClassAccordion" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassAccordion_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClassAccordion_classKey_idx" ON "ClassAccordion"("classKey");

CREATE TABLE "ClassExclusive" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassExclusive_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClassExclusive_classKey_idx" ON "ClassExclusive"("classKey");

CREATE TABLE "ClassSyllabus" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "topics" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassSyllabus_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClassSyllabus_classKey_idx" ON "ClassSyllabus"("classKey");

CREATE TABLE "ClassFaq" (
    "id" SERIAL NOT NULL,
    "classKey" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassFaq_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClassFaq_classKey_idx" ON "ClassFaq"("classKey");

ALTER TABLE "ClassDetail" ADD COLUMN "group" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ClassDetail" ADD COLUMN "paymentInfo" TEXT NOT NULL DEFAULT '';

UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'five';
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'six';
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'seven';
UPDATE "ClassDetail" SET "group" = 'ক্লাস ৫-৮', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'eight';
UPDATE "ClassDetail" SET "group" = 'এসএসসি', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'nine';
UPDATE "ClassDetail" SET "group" = 'এসএসসি', "paymentInfo" = 'অফিসে এসে নগদ, বিকাশ বা নগদে বেতন পরিশোধ করা যাবে। ভর্তির সময় অফিসে যোগাযোগ করুন: ০১৭৭৬-৯৯৭৬৮৮।' WHERE "key" = 'ten';

INSERT INTO "ClassAccordion" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'ক্লাসের পড়া ক্লাসেই শেষ', 'প্রতিটি বিষয়ের পড়া ক্লাসেই বুঝিয়ে দেওয়া হয়, যাতে বাড়িতে শুধু অনুশীলন করলেই চলে।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'পুরো সিলেবাসের উপর পরীক্ষা প্রস্তুতি', 'পুরো সিলেবাস ধরে ধাপে ধাপে পড়ানো হয় এবং নিয়মিত পরীক্ষার মাধ্যমে প্রস্তুতি যাচাই করা হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'বছরজুড়ে সাপোর্ট ও গাইডলাইন', 'বছরজুড়ে শিক্ষকদের তত্ত্বাবধানে পড়াশোনার পাশাপাশি পরীক্ষার সাজেশন ও গাইডলাইন দেওয়া হয়।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'এক্সপার্ট টিচার প্যানেল', 'অভিজ্ঞ শিক্ষকবৃন্দ প্রতিটি বিষয় সহজভাবে বুঝিয়ে দেন এবং শিক্ষার্থীদের প্রশ্নের উত্তর দেন।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'সাফল্যের ধারাবাহিকতা', 'নিয়মিত ক্লাস, পরীক্ষা ও মডেল টেস্টের মাধ্যমে শিক্ষার্থীরা ধারাবাহিকভাবে ভালো ফল করে আসছে।', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "ClassExclusive" ("classKey", "title", "description", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'সাপ্তাহিক মডেল টেস্ট', 'প্রতি সপ্তাহে মডেল টেস্ট ও মূল্যায়নের মাধ্যমে পরীক্ষার প্রস্তুতি যাচাই করা হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'বিশেষ সাজেশন', 'পরীক্ষার আগে গুরুত্বপূর্ণ সাজেশন ও নোট দেওয়া হয়।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "ClassFaq" ("classKey", "question", "answer", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'ক্লাস কখন শুরু হবে?', 'সকাল ৭:১০ মিনিটে প্রথম পিরিয়ড শুরু হয়। ক্লাস সকাল ৭:১০ থেকে ৯:১০ পর্যন্ত হয়।', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'কোথায় ক্লাস করতে হবে?', 'অনুসন্ধানী শিক্ষালয় পাবনা (QAP), শিবপুর বাজার, আটঘরিয়া, পাবনা — ক্যাম্পাসে এসে ক্লাস করতে হবে।', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'বেতন কীভাবে দেব?', 'অফিসে এসে নগদে, অথবা বিকাশ/নগদে বেতন পরিশোধ করা যাবে।', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'ভর্তি কীভাবে হব?', 'অফিসে এসে ভর্তি ফরম পূরণ করে ভর্তি হতে হবে। বিস্তারিত জানতে কল করুন ০১৭৭৬-৯৯৭৬৮৮।', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO "ClassSyllabus" ("classKey", "subject", "topics", "active", "sortOrder", "createdAt", "updatedAt") VALUES
  ('five', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('five', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('six', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('seven', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'গণিত', 'পাটিগণিত, বীজগণিত ও জ্যামিতির মৌলিক ধারণা', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বিজ্ঞান', 'জীববিজ্ঞান, পদার্থবিজ্ঞান ও রসায়নের মৌলিক ধারণা', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('eight', 'বাংলাদেশ ও বিশ্বপরিচয়', 'ইতিহাস, ভূগোল ও নাগরিক জীবন', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'গণিত', 'বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'পদার্থবিজ্ঞান', 'গতি, বল, শক্তি ও আলো', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'রসায়ন', 'পদার্থের গঠন, মৌল ও রাসায়নিক বিক্রিয়া', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('nine', 'জীববিজ্ঞান', 'জীবন, পরিবেশ ও মানবদেহ', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'বাংলা', 'ব্যাকরণ, রচনা ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'ইংরেজি', 'গ্রামার, কম্পোজিশন ও পাঠ্যবইয়ের সম্পূর্ণ সিলেবাস', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'গণিত', 'বীজগণিত, জ্যামিতি ও ত্রিকোণমিতি', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'পদার্থবিজ্ঞান', 'গতি, বল, শক্তি ও আলো', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'রসায়ন', 'পদার্থের গঠন, মৌল ও রাসায়নিক বিক্রিয়া', true, 4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('ten', 'জীববিজ্ঞান', 'জীবন, পরিবেশ ও মানবদেহ', true, 5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
