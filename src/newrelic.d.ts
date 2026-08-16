declare module 'newrelic' {
  function noticeError(error: Error, customAttributes?: Record<string, string | number | boolean>): void;
  function addCustomAttributes(attributes: Record<string, string | number | boolean>): void;
}