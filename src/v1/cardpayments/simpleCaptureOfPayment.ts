/*
 * This file was automatically generated.
 */
import { validate } from "jsonschema";
import { json } from "../../utils/communicator";
import { PaymentContext, SdkContext, SdkResponse } from "../../model";
import { ApiActionResponse, ApiCaptureRequest, ApiPaymentErrorResponse } from "../model/domain";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const requestSchema = require("../../../schemas/v1/ApiCaptureRequest.json");

export function simpleCaptureOfPayment(
  sdkContext: SdkContext,
): (
  acquirerId: string,
  merchantId: string,
  paymentId: string,
  body: ApiCaptureRequest,
  paymentContext?: PaymentContext | null,
) => Promise<SdkResponse<ApiActionResponse, ApiPaymentErrorResponse>> {
  return function (acquirerId, merchantId, paymentId, body, paymentContext): Promise<SdkResponse<ApiActionResponse, ApiPaymentErrorResponse>> {
    // validate body
    const isValidRequest = validate(body, requestSchema);
    if (!isValidRequest.valid) {
      const logger = sdkContext.getLogger();
      if (sdkContext.isLoggingEnabled()) {
        logger("error", isValidRequest.errors);
      }
      throw new Error(isValidRequest.errors.toString());
    }
    return json(
      {
        method: "POST",
        modulePath: `/processing/v1/${acquirerId}/${merchantId}/payments/${paymentId}/captures`,
        body,
        paymentContext: paymentContext,
      },
      sdkContext,
    ) as Promise<SdkResponse<ApiActionResponse, ApiPaymentErrorResponse>>;
  };
}
