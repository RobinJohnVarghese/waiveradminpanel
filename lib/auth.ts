import axios from "axios";
import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { env } from "@/env.mjs";
import { Permission } from "@/types/next-auth";

function getJwtExpiryMs(jwtToken?: string): number | null {
  if (!jwtToken) return null;
  try {
    const parts = jwtToken.split(".");
    if (parts.length < 2) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof payload?.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

async function refreshAccessToken(token: any) {
  if (!token?.refreshToken) {
    return { ...token, accessToken: undefined, error: "RefreshAccessTokenError" };
  }
  try {
    const baseUrl = env.BACKEND_URL?.replace(/\/$/, "");
    const response = await axios.post(
      `${baseUrl}/api/v1/staff/refresh-token/`,
      { refresh_token: token.refreshToken },
      { headers: { "Content-Type": "application/json" }, timeout: 8000 }
    );
    const data = response.data?.data;
    if (!data?.access_token) {
      return { ...token, accessToken: undefined, error: "RefreshAccessTokenError" };
    }
    return {
      ...token,
      accessToken: data.access_token,
      refreshToken: data.refresh_token || token.refreshToken,
      accessTokenExpires: getJwtExpiryMs(data.access_token) ?? Date.now() + 29 * 24 * 60 * 60 * 1000,
      error: undefined,
    };
  } catch {
    return { ...token, accessToken: undefined, error: "RefreshAccessTokenError" };
  }
}

export const authOptions: NextAuthOptions = {
  secret: env.NEXTAUTH_SECRET,
  debug: false,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      id: "login",
      name: "Login",
      type: "credentials",
      credentials: {},
      async authorize(credentials, req) {
        const { username, password } = credentials as {
          username: string;
          password: string;
        };
        return (
          (await axios({
            method: "post",
            url: `${env.BACKEND_URL?.replace(/\/$/, "")}/api/v1/staff/login/`,
            data: JSON.stringify({
              username: username,
              password: password,
            }),
            headers: {
              "Content-Type": "application/json",
            },
          })
            .then((response) => {
              return response.data;
            })
            .catch((error) => {
              console.log("BACKEND ERROR RESPONSE:", error.response?.data || error.message);
              throw new Error(error.response?.data?.error || (error.response?.data ? JSON.stringify(error.response?.data) : null) || error.message || "Login failed");
            })) || null
        );
      },
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      session.accessToken = token.error ? undefined : (token.accessToken as string | undefined);
      session.refreshToken = token.refreshToken as string | undefined;
      session.error = token.error as string | undefined;
      if (session.user) {
        session.user.name = token.name;
        session.user.id = token.userId as string;
        session.user.isAdmin = Boolean(token.isAdmin);
        session.user.permissions = token.permissions as Permission;
      }
      return session;
    },
    async jwt({ token, user }) {
      if (user) {
        const accessToken = user.data.access_token;
        return {
          ...token,
          accessToken,
          refreshToken: user.data.refresh_token,
          accessTokenExpires: getJwtExpiryMs(accessToken) ?? Date.now() + 29 * 24 * 60 * 60 * 1000,
          userId: user.data.id,
          name: user.data.fullname,
          isAdmin: Boolean(user.data.is_admin),
          permissions: user.data.permissions,
          error: undefined,
        };
      }

      const expiresAt = (token.accessTokenExpires as number | undefined) ?? getJwtExpiryMs(token.accessToken as string | undefined);
      if (token.accessToken && expiresAt && Date.now() < expiresAt - 5 * 60 * 1000) {
        return token;
      }

      return refreshAccessToken(token);
    },
  },
};
