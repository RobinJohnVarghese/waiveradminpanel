import serverConnectAPI from "./server-connect-api";

export const fetchAPIData = async (params = {} as any): Promise<any> => {
    const { apiEndpoint, ...restParams } = params;
    try {
        return await serverConnectAPI.get(apiEndpoint, { params: restParams });
    } catch (error: any) {
        if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT")) {
            throw error;
        }
        return null;
    }
};
