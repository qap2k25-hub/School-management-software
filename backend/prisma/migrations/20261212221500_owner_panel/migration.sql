-- Owner panel (মালিকের প্যানেল, 2026-12-12): Institution +
-- InstitutionPayment for Rakibul's SaaS control room. Switches are
-- stored now; site-wide enforcement comes with the multi-tenant
-- foundation. Every new table uses "id" SERIAL NOT NULL.
-- Develop only: NOT applied to the live Neon database until deploy
-- to main.

-- CreateTable
CREATE TABLE "Institution" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL DEFAULT '',
    "coreDivision" TEXT NOT NULL DEFAULT 'madrasa',
    "divisions" TEXT NOT NULL DEFAULT '{}',
    "features" TEXT NOT NULL DEFAULT '{}',
    "package" TEXT NOT NULL DEFAULT 'basic',
    "monthlyRent" INTEGER NOT NULL DEFAULT 0,
    "isOwn" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InstitutionPayment" (
    "id" SERIAL NOT NULL,
    "institutionId" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "note" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstitutionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InstitutionPayment_institutionId_month_key" ON "InstitutionPayment"("institutionId", "month");

-- CreateIndex
CREATE INDEX "InstitutionPayment_month_idx" ON "InstitutionPayment"("month");

-- AddForeignKey
ALTER TABLE "InstitutionPayment" ADD CONSTRAINT "InstitutionPayment_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Owner login: separate account + session tables (no default
-- password; Rakibul creates the account on first run).
CREATE TABLE "OwnerAccount" (
    "id" SERIAL NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OwnerAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OwnerAccount_username_key" ON "OwnerAccount"("username");

CREATE TABLE "OwnerSession" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OwnerSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OwnerSession_tokenHash_key" ON "OwnerSession"("tokenHash");

CREATE INDEX "OwnerSession_ownerId_idx" ON "OwnerSession"("ownerId");

ALTER TABLE "OwnerSession" ADD CONSTRAINT "OwnerSession_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "OwnerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
