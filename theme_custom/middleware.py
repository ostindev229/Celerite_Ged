from django.utils import translation


class ForceFrenchMiddleware:
    """
    Force the UI language to French for all requests.

    This keeps localization predictable for this local custom deployment.
    """

    language_code = 'fr'

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        translation.activate(self.language_code)
        request.LANGUAGE_CODE = self.language_code

        response = self.get_response(request)
        response.set_cookie('django_language', self.language_code)
        return response
