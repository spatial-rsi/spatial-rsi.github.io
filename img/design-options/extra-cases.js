window.SUPPLEMENT_EXTRA = {
  cases: [
    {
      id: 'three-agents',
      kind: 'comparison',
      questionBoxes: [[0, 0, 2063, 176]],
      tab: 'Comparison with spatial agents',
      meta: 'MindCube',
      title: 'Comparison with spatial agents',
      question: 'From the viewpoint presented in image 4, what is to the right of the cans?',
      referenceLabel: 'Correct answer',
      reference: 'B, Bicycle and TV',
      figure: {src: 'img/design-options/case-three-methods.png', width: 2063, height: 1380, alt: 'One MindCube question answered by three spatial agents: pySpatial with a pre-composed workflow, SpatialClaw with interactive tool use, and Spatial-RSI with geometric feedback.'},
      overview: 'On the same MindCube query, Spatial-RSI uses a workflow revised with geometric feedback to measure each option\'s offset in the camera frame of image 4 and answers correctly.',
      steps: [
        {
          label: 'pySpatial',
          box: [8, 190, 536, 1364],
          text: 'pySpatial answers from a rendered view.',
          result: {text: 'Answer: D, White Walls and Windows', ok: false}
        },
        {
          label: 'SpatialClaw',
          box: [552, 190, 1082, 1364],
          text: 'SpatialClaw asks a VLM about image 4.',
          result: {text: 'Answer: D, White Walls and Windows', ok: false}
        },
        {
          label: 'Spatial-RSI',
          box: [1102, 190, 2056, 1364],
          text: 'Spatial-RSI uses a workflow revised with geometric feedback to measure each option\'s offset in the camera frame of image 4 and answers correctly.',
          result: {text: 'Answer: B, Bicycle and TV', ok: true}
        }
      ]
    }
  ]
};
