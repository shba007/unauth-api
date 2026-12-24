CREATE TYPE "public"."Gender" AS ENUM('Male', 'Female', 'Other');--> statement-breakpoint
CREATE TABLE "User" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"email" text,
	"phone" text NOT NULL,
	"dob" timestamp with time zone NOT NULL,
	"gender" "Gender" NOT NULL,
	"userId" uuid DEFAULT gen_random_uuid(),
	"influencerId" uuid DEFAULT gen_random_uuid(),
	CONSTRAINT "User_email_unique" UNIQUE("email"),
	CONSTRAINT "User_phone_unique" UNIQUE("phone"),
	CONSTRAINT "User_userId_unique" UNIQUE("userId"),
	CONSTRAINT "User_influencerId_unique" UNIQUE("influencerId")
);
