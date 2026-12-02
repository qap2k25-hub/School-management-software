-- Add the Testimonial table for the public homepage testimonials section
-- (10 Minute School style, at the very bottom of the page). Demo rows are
-- seeded here; the admin edits/replaces them later from the testimonials
-- panel (/testimonials).
CREATE TABLE "Testimonial" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "classLabel" TEXT NOT NULL DEFAULT '',
    "comment" TEXT NOT NULL DEFAULT '',
    "avatarKind" TEXT NOT NULL DEFAULT 'male',
    "gradient" TEXT NOT NULL DEFAULT 'maroon',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Testimonial_pkey" PRIMARY KEY ("id")
);

-- Demo testimonials (placeholders — replace with real ones from the admin panel).
-- NOTE: updatedAt has no DEFAULT in Prisma's schema (it is set client-side
-- on update), so the seed rows must set it explicitly — otherwise the
-- INSERT fails with a NOT NULL violation on "updatedAt".
INSERT INTO "Testimonial" ("name", "classLabel", "comment", "avatarKind", "gradient", "active", "sortOrder", "createdAt", "updatedAt") VALUES
('তুসার', 'নবম শ্রেণি', 'QAP-এ ভর্তি হওয়ার পর পড়াশোনায় অনেক আত্মবিশ্বাস বেড়েছে। শিক্ষকরা প্রতিটা বিষয় খুব যত্ন নিয়ে পড়ান, আর নিয়মিত মডেল টেস্টের কারণে পরীক্ষার ভয়টাই চলে গেছে। এখন কঠিন বিষয়গুলোও সহজ মনে হয়।', 'male', 'maroon', true, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('ফাতিমা', 'অষ্টম শ্রেণি', 'নূরানী কোরআন ক্লাসে আমি খুব উপকৃত হয়েছি। ধাপে ধাপে সহজভাবে শেখানো হয়েছে, তাজবিদ এখন অনেক সহজ লাগছে।', 'female', 'olive', true, 2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('রাফি', 'দশম শ্রেণি', 'আদর্শ কোচিং বিভাগের মডেল টেস্টগুলো একদম পরীক্ষার মতো। নিয়মিত মডেল টেস্টের মাধ্যমে নিজেকে যাচাই করতে পারছি, এখন আত্মবিশ্বাস অনেক বেড়েছে। শিক্ষকরা দুর্বল বিষয়ে আলাদা গুরুত্ব দেন।', 'male', 'navy', true, 3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
