import json
from pathlib import Path

from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes
from rest_framework.response import Response

DATA = Path(__file__).resolve().parent


def content(name):
    return json.loads((DATA / name).read_text(encoding='utf-8'))


EXHIBITS = content('exhibits.json')
MISSION = content('mission.json')


class DecisionSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=tuple(MISSION))
    choice = serializers.CharField(max_length=48)

    def validate(self, attrs):
        choices = MISSION[attrs['stage']]['choices']
        if not any(choice['id'] == attrs['choice'] for choice in choices):
            raise serializers.ValidationError({'choice': 'Ce choix ne correspond pas à cette étape.'})
        return attrs


def stage_data(stage):
    return {
        'id': stage,
        'title': MISSION[stage]['title'],
        'prompt': MISSION[stage]['prompt'],
        'evidence': MISSION[stage]['evidence'],
        'choices': [
            {'id': choice['id'], 'label': choice['label'], 'preview': choice['preview']} for choice in MISSION[stage]['choices']
        ],
    }


@api_view(['GET'])
def catalogue(request):
    return Response(EXHIBITS)


@api_view(['GET'])
def investigation(request):
    return Response(stage_data('signalement'))


# Resolving a choice stores nothing and does not depend on the visitor. Without
# authentication, a signed-in visitor's session no longer makes DRF demand a
# CSRF token that the museum client does not send.
@api_view(['POST'])
@authentication_classes([])
def resolve(request):
    serializer = DecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    stage, choice_id = serializer.validated_data.values()
    choice = next(choice for choice in MISSION[stage]['choices'] if choice['id'] == choice_id)
    return Response({
        'feedback': choice['feedback'],
        'outcome': choice.get('outcome'),
        'next': stage_data(choice['next']) if choice.get('next') else None,
    })
