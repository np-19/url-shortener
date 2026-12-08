import axios from 'axios';
import constants from '../configs/constants';
import authService from './authService';
import apiClient from './apiClient';
import {
  apiErrorSchema,
  urlDataSchema,
  urlResponseSchema,
  urlsResponseSchema,
  type UrlData,
  type UrlItem,
  type UrlResponse,
  type UrlsResponse,
} from '../schemas/apiSchemas';

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (!axios.isAxiosError(error) || !error.response) return fallback;
  const parsed = apiErrorSchema.safeParse(error.response.data);
  return parsed.success ? parsed.data.message || parsed.data.error || fallback : fallback;
};

const urlService = {
  async createUrl(urlData: UrlData): Promise<UrlResponse> {
    const validated = urlDataSchema.safeParse(urlData);
    if (!validated.success) {
      throw new Error(validated.error.issues[0]?.message ?? 'Invalid request payload');
    }

    if (!authService.getAccessToken()) {
      throw new Error('You must be logged in to create short URLs');
    }

    try {
      const response = await apiClient.post('/create', validated.data);
      const result = urlResponseSchema.safeParse(response.data);
      if (!result.success) {
        throw new Error('Unexpected response format while creating short URL');
      }
      return result.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        throw new Error('Custom alias is already in use. Please choose a different one.');
      }
      throw new Error(getApiErrorMessage(error, 'Failed to create short URL'));
    }
  },

  async getMyUrls(cursor?: string): Promise<UrlsResponse> {
    if (!authService.getAccessToken()) {
      throw new Error('Not authenticated');
    }

    try {
      const response = await apiClient.get('/my-urls', { params: cursor ? { cursor } : undefined });
      const result = urlsResponseSchema.safeParse(response.data);
      if (!result.success) {
        throw new Error(result.error.issues[0]?.message ?? 'Unexpected response format while fetching your URLs');
      }
      return result.data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to fetch URLs'));
    }
  },

  async checkAliasAvailability(alias: string): Promise<{ available: boolean; message?: string }> {
    try {
      const response = await apiClient.get('/check-alias', { params: { alias } });
      const payload = response.data as { available?: boolean; message?: string };
      return { available: Boolean(payload.available), message: payload.message };
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to validate custom alias'));
    }
  },

  getShortUrl(shortId: string): string {
    return `${constants.backendUrl}/${shortId}`;
  },
};

export default urlService;
export type { UrlData, UrlItem, UrlResponse, UrlsResponse };
