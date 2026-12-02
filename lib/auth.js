
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";

import { connectDB } from "@/lib/mongodb";

const credentialsSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: process.env.AUTH_SECRET,

  trustHost: process.env.NODE_ENV !== "production",

  pages: {
    signIn: "/login",
  },

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60,
  },

  providers: [
    Credentials({
      name: "Employee Login",

      credentials: {
        email: {
          label: "Email",
          type: "email",
          placeholder: "employee@company.com",
        },

        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(credentials) {
        const validation =
          credentialsSchema.safeParse(credentials);

        if (!validation.success) {
          return null;
        }

        const email = validation.data.email
          .trim()
          .toLowerCase();

        const password = validation.data.password;

        const db = await connectDB();

        const user = await db.collection("users").findOne({
          email,
          status: "active",
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const isValid = await bcrypt.compare(
          password,
          user.passwordHash
        );

        if (!isValid) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          departmentId: user.departmentId?.toString() || null,
          employeeCode: user.employeeCode,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.departmentId = user.departmentId;
        token.employeeCode = user.employeeCode;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.departmentId = token.departmentId;
        session.user.employeeCode = token.employeeCode;
      }

      return session;
    },
  },
});
