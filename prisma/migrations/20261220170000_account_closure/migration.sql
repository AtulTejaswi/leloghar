-- Time the account was closed by the user.

ALTER TABLE "User" ADD COLUMN "closedAt" TIMESTAMP(3);
