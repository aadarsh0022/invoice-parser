import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "@invoice-parser/db";
import { hashPassword, verifyPassword } from "./password";
import { clientIp, rateLimit } from "./rate-limit";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

// Verified against when the email is unknown, so a missing account costs the
// same scrypt work as a wrong password and response timing doesn't reveal
// which emails are registered.
const DUMMY_HASH = hashPassword("timing-equaliser-not-a-real-password");

const LOGIN_LIMIT = { perEmail: 10, perIp: 30, windowSeconds: 15 * 60 };

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const ip = clientIp(request);
        const [emailOk, ipOk] = await Promise.all([
          rateLimit(`login:email:${email}`, LOGIN_LIMIT.perEmail, LOGIN_LIMIT.windowSeconds),
          rateLimit(`login:ip:${ip}`, LOGIN_LIMIT.perIp, LOGIN_LIMIT.windowSeconds),
        ]);
        if (!emailOk || !ipOk) return null;

        const user = await prisma.user.findUnique({
          where: { email },
          include: { memberships: { orderBy: { createdAt: "asc" } } },
        });
        if (!user) {
          verifyPassword(password, DUMMY_HASH);
          return null;
        }
        if (!verifyPassword(password, user.passwordHash)) return null;

        // A user without a workspace has nothing to sign in to.
        const primaryMembership = user.memberships[0];
        if (!primaryMembership) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name ?? undefined,
          organizationId: primaryMembership.organizationId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.organizationId = (user as { organizationId?: string }).organizationId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const u = session.user as { id?: string; organizationId?: unknown };
        u.id = token.sub;
        u.organizationId = token.organizationId;
      }
      return session;
    },
  },
});
