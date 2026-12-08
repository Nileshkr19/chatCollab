export interface ApiResponse<T> {
  statusCode: number;
  data: T;
  message: string;
  success: boolean;
}

export interface ApiFieldError {
  field?: string;
  path?: string[];
  message: string;
}

export interface NormalizedApiError {
  status: number;
  message: string;
  errors: ApiFieldError[];
  isNetworkError: boolean;
  isUnauthorized: boolean;
  isForbidden: boolean;
}
