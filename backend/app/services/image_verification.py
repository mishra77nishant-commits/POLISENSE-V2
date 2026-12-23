import os
import json
import asyncio
import traceback
import base64

from pathlib import Path
from io import BytesIO
from typing import Any, Dict

from dotenv import load_dotenv
from PIL import Image, UnidentifiedImageError

from groq import Groq


# =========================================================
# ENVIRONMENT CONFIGURATION
# =========================================================

# Automatically locate backend/.env
BACKEND_ENV_PATH = (
    Path(__file__).resolve().parents[2] / ".env"
)

load_dotenv(dotenv_path=BACKEND_ENV_PATH)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

MODEL_NAME = os.getenv(
    "GROQ_VISION_MODEL",
    "qwen/qwen3.8-27b"
)

MAX_IMAGE_SIZE = 10 * 1024 * 1024  # 10 MB

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp"
}

ALLOWED_IMAGE_FORMATS = {
    "JPEG",
    "PNG",
    "WEBP"
}


# =========================================================
# CUSTOM EXCEPTION
# =========================================================

class ImageVerificationError(Exception):
    """Raised when image verification cannot be completed."""
    pass


# =========================================================
# IMAGE VALIDATION
# =========================================================

def validate_image(
    image_bytes: bytes,
    content_type: str
) -> Dict[str, Any]:

    if not image_bytes:
        raise ImageVerificationError(
            "No image was uploaded."
        )

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise ImageVerificationError(
            "Image size must be less than 10 MB."
        )

    if content_type not in ALLOWED_IMAGE_TYPES:
        raise ImageVerificationError(
            "Only JPG, PNG and WEBP images are supported."
        )

    try:
        image = Image.open(
            BytesIO(image_bytes)
        )

        image.verify()

        # Reopen image after verification
        image = Image.open(
            BytesIO(image_bytes)
        )

        width, height = image.size

        image_format = image.format

        if image_format not in ALLOWED_IMAGE_FORMATS:
            raise ImageVerificationError(
                "Unsupported image format."
            )

        if width < 100 or height < 100:
            raise ImageVerificationError(
                "Image resolution is too low. "
                "Please upload a clearer photograph."
            )

        # Confirm MIME type matches actual image format
        expected_formats = {
            "image/jpeg": "JPEG",
            "image/png": "PNG",
            "image/webp": "WEBP"
        }

        if expected_formats.get(content_type) != image_format:
            raise ImageVerificationError(
                "Image format does not match uploaded file type."
            )

        return {
            "width": width,
            "height": height,
            "format": image_format,
            "size_bytes": len(image_bytes)
        }

    except UnidentifiedImageError:
        raise ImageVerificationError(
            "Uploaded file is not a valid image."
        )

    except ImageVerificationError:
        raise

    except Exception as exc:

        print(
            "Image validation error:",
            str(exc)
        )

        raise ImageVerificationError(
            "Unable to read the uploaded image."
        )


# =========================================================
# GROQ VISION VERIFICATION PROMPT
# =========================================================

def build_verification_prompt(
    category: str,
    description: str,
    location: str
) -> str:

    return f"""
You are an AI visual evidence verification system
for Vikasit Kanpur, a citizen grievance platform.

Your responsibility is to analyse the uploaded photograph
and determine whether it visually supports the complaint.

=================================================
COMPLAINT DETAILS
=================================================

Category:
{category}

Description:
{description}

Claimed Location:
{location}

=================================================
IMAGE ANALYSIS INSTRUCTIONS
=================================================

1. Carefully inspect the uploaded photograph.

2. Identify the actual issue visible in the image.

3. Compare the visible issue with the complaint description.

4. If the complaint mentions road potholes,
   check whether potholes or road damage are visible.

5. If the complaint mentions garbage,
   check whether garbage or waste is visible.

6. If the complaint mentions waterlogging,
   check whether accumulated water is visible.

7. If the complaint mentions damaged streetlights,
   check whether damaged streetlights are visible.

8. If the photograph is completely unrelated
   to the complaint, mark it as irrelevant.

9. If the image is blurry, dark, unclear
   or insufficient, recommend manual review.

10. Do not assume that the photograph belongs
    to the claimed location.

11. Never invent GPS coordinates, addresses
    or location evidence.

12. A photograph alone cannot establish
    the exact street or locality.

13. Do not reject a genuine complaint merely
    because the photograph is slightly unclear.

14. Base your decision only on visible evidence.

=================================================
DECISION RULES
=================================================

VERIFIED:
Use when the photograph clearly supports
the complaint and image quality is good.

REJECTED:
Use only when the photograph is clearly
unrelated to the complaint.

MANUAL_REVIEW:
Use when the evidence is ambiguous,
image quality is poor or confidence is low.

=================================================
RETURN FORMAT
=================================================

Return ONLY valid JSON.

{{
    "is_relevant": true,
    "confidence": 0.85,
    "detected_issue": "Visible road potholes",
    "reason": "The photograph visibly shows potholes matching the complaint.",
    "image_quality": "good",
    "decision": "verified",
    "location_verification": "not_verified",
    "message": "Photo appears relevant to the complaint."
}}

Allowed values:

is_relevant:
true or false

image_quality:
good, poor, unclear

decision:
verified, rejected, manual_review

location_verification:
verified, not_verified, unavailable

IMPORTANT:

- Confidence must reflect your actual visual assessment.
- Never invent confidence or visual evidence.
- Never claim location verification from visual appearance alone.
- Return JSON only.
- Do not include Markdown.
"""


# =========================================================
# VALIDATE GROQ RESPONSE
# =========================================================

def validate_ai_response(
    result: Dict[str, Any]
) -> Dict[str, Any]:

    if not isinstance(result, dict):
        raise ImageVerificationError(
            "AI returned an invalid response format."
        )

    required_fields = [
        "is_relevant",
        "confidence",
        "detected_issue",
        "reason",
        "image_quality",
        "decision",
        "location_verification",
        "message"
    ]

    for field in required_fields:

        if field not in result:
            raise ImageVerificationError(
                f"AI response is missing field: {field}"
            )

    # Validate relevance
    if not isinstance(result["is_relevant"], bool):

        result["is_relevant"] = False

        result["decision"] = "manual_review"

    # Validate decision
    allowed_decisions = [
        "verified",
        "rejected",
        "manual_review"
    ]

    if result["decision"] not in allowed_decisions:

        result["decision"] = "manual_review"

    # Validate image quality
    allowed_quality = [
        "good",
        "poor",
        "unclear"
    ]

    if result["image_quality"] not in allowed_quality:

        result["image_quality"] = "unclear"

        result["decision"] = "manual_review"

    # Validate confidence
    try:

        confidence = float(result["confidence"])

        if not 0 <= confidence <= 1:
            raise ValueError("Confidence out of range")

        result["confidence"] = confidence

    except (ValueError, TypeError):

        result["confidence"] = 0.0

        result["decision"] = "manual_review"

    # Image-only verification cannot confirm locality.
    result["location_verification"] = "not_verified"

    # Conservative decision rules
    if result["decision"] == "verified":

        if (
            not result["is_relevant"]
            or result["confidence"] < 0.75
            or result["image_quality"] != "good"
        ):

            result["decision"] = "manual_review"

    if result["decision"] == "rejected":

        if result["is_relevant"]:

            result["decision"] = "manual_review"

    result["verification_status"] = result["decision"]

    return result


# =========================================================
# GROQ VISION API CALL
# =========================================================

def call_groq(
    client: Groq,
    prompt: str,
    image_bytes: bytes,
    content_type: str
):
    """
    Send the uploaded image to Groq's vision-capable chat-completions API.
    Groq accepts local image data as a base64 data URL.
    """

    encoded_image = base64.b64encode(image_bytes).decode("utf-8")
    image_data_url = f"data:{content_type};base64,{encoded_image}"

    return client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": prompt
                    },
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": image_data_url,
                            "detail": "high"
                        }
                    }
                ]
            }
        ],
        temperature=0.1,
        max_completion_tokens=1200,
        response_format={"type": "json_object"}
    )


# =========================================================
# MAIN IMAGE VERIFICATION FUNCTION
# =========================================================

async def verify_complaint_image(

    image_bytes: bytes,

    content_type: str,

    category: str,

    description: str,

    location: str

) -> Dict[str, Any]:

    # STEP 1: Validate image

    image_info = validate_image(
        image_bytes=image_bytes,
        content_type=content_type
    )

    # STEP 2: Validate complaint information

    if not category or not category.strip():

        raise ImageVerificationError(
            "Complaint category is required."
        )

    if not description or len(description.strip()) < 10:

        raise ImageVerificationError(
            "Please provide a detailed complaint description."
        )

    if not location or not location.strip():

        raise ImageVerificationError(
            "Complaint location is required."
        )

    # STEP 3: Check Groq API key

    if not GROQ_API_KEY:

        raise ImageVerificationError(
            "GROQ_API_KEY is missing in backend/.env or backend environment variables."
        )

    try:

        # STEP 4: Initialize Groq client

        client = Groq(
            api_key=GROQ_API_KEY
        )

        # STEP 5: Build prompt

        prompt = build_verification_prompt(

            category=category,

            description=description,

            location=location
        )

        # STEP 6: Call Groq Vision without blocking
        # the FastAPI event loop

        response = await asyncio.to_thread(

            call_groq,

            client,

            prompt,

            image_bytes,

            content_type
        )

        # STEP 7: Check response

        if (
            not response
            or not response.choices
            or not response.choices[0].message.content
        ):

            raise ImageVerificationError(
                "AI could not analyse the uploaded photograph."
            )

        # STEP 8: Parse JSON

        result = json.loads(
            response.choices[0].message.content
        )

        # STEP 10: Validate AI response

        result = validate_ai_response(
            result
        )

        # STEP 11: Add image metadata

        result["image_info"] = image_info

        # STEP 12: Add model information

        result["model"] = MODEL_NAME
        result["provider"] = "groq"

        return result

    # =====================================================
    # ERROR HANDLING
    # =====================================================

    except ImageVerificationError:

        raise

    except json.JSONDecodeError:

        raise ImageVerificationError(
            "AI returned an invalid verification response."
        )

    except Exception as exc:

        print(
            "\n========== GROQ IMAGE VERIFICATION ERROR =========="
        )

        print(
            "Error Type:",
            type(exc).__name__
        )

        print(
            "Error Message:",
            str(exc)
        )

        traceback.print_exc()

        print(
            "=====================================================\n"
        )

        raise ImageVerificationError(
            f"Image verification failed: "
            f"{type(exc).__name__}: {str(exc)}"
        )