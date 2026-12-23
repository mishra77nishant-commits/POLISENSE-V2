import logging

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.services.image_verification import (
    verify_complaint_image,
    ImageVerificationError
)

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/api/complaints",
    tags=["Citizen Complaint Verification"]
)


@router.post("/verify-photo")
async def verify_complaint_photo(
    category: str = Form(...),
    description: str = Form(...),
    location: str = Form(...),
    photo: UploadFile = File(...)
):
    """
    Verify whether the uploaded photograph visually supports
    the citizen's complaint.
    """

    # Validate complaint details
    if not category.strip():
        raise HTTPException(
            status_code=400,
            detail="Complaint category is required."
        )

    if len(description.strip()) < 20:
        raise HTTPException(
            status_code=400,
            detail="Complaint description must contain at least 20 characters."
        )

    if not location.strip():
        raise HTTPException(
            status_code=400,
            detail="Complaint location is required."
        )

    # Validate uploaded file
    if not photo:
        raise HTTPException(
            status_code=400,
            detail="Please upload complaint evidence."
        )

    # Read uploaded image
    image_bytes = await photo.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="Uploaded image is empty."
        )

    try:
        # Run AI image verification
        result = await verify_complaint_image(
            image_bytes=image_bytes,
            content_type=photo.content_type or "",
            category=category,
            description=description,
            location=location
        )

        # Return verification result
        return {
            "success": True,
            "message": "Image verification completed.",
            "verification": result
        }

    except ImageVerificationError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc)
        )

    except Exception:
        logger.exception("Complaint image verification failed.")

        raise HTTPException(
            status_code=500,
            detail="Unable to verify complaint image. Please try again."
        )