-- CreateTable
CREATE TABLE "GroupUnlockAttempt" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupUnlockAttempt_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "GroupUnlockAttempt_windowStart_idx" ON "GroupUnlockAttempt"("windowStart");
